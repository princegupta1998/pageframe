import "server-only";
import type { Browser, HTTPRequest, Page } from "puppeteer-core";
import type { Device } from "./devices";
import type { CaptureOptions } from "./options";
import { hostIsSafe } from "./guard";
import { authHeader, type SiteLogin } from "./auth";
import { singleProcess } from "./browser";
import sharp from "sharp";

const MAX_HEIGHT = Number(process.env.MAX_PAGE_HEIGHT) || 16000;

// Vercel functions can return at most 4.5 MB, so images are kept under ~4.2 MB.
const MAX_BYTES = 4_200_000;

// Ad networks and trackers slow pages down and make every screenshot different.
const AD_HOSTS = /(googlesyndication|doubleclick|googleadservices|google-analytics|googletagmanager|adservice\.google|amazon-adsystem|facebook\.net|connect\.facebook|hotjar|clarity\.ms|taboola|outbrain|mediavine|adthrive|raptive|ezoic|criteo|pubmatic|rubiconproject|openx|casalemedia|adnxs|scorecardresearch|quantserve|quantcount|moatads|sharethrough|33across|teads|yieldmo|smartadserver)/i;

const COOKIE_SELECTORS = [
  "#cookie-notice", "#cookie-law-info-bar", ".cli-modal", ".cky-consent-container", ".cky-overlay",
  "#cmplz-cookiebanner-container", ".cmplz-cookiebanner", "#moove_gdpr_cookie_info_bar",
  "#CybotCookiebotDialog", "#onetrust-consent-sdk", ".cc-window", ".cc-banner", "#cookie-consent",
  ".fc-consent-root", "#qc-cmp2-container", ".termly-styles-root", "#usercentrics-root",
  ".elementor-popup-modal", ".dialog-lightbox-widget", ".pum-overlay",
];

/**
 * Makes the page look "settled", the way a visitor sees it after a few seconds:
 * - animations and transitions finish instantly instead of being caught halfway
 * - Elementor, AOS and WOW.js entrance animations are shown instead of staying invisible
 * - content-visibility:auto is turned off: Chrome skips drawing those sections when
 *   they are outside the screen, which leaves blank holes in full-page screenshots
 */
const BASE_CSS = `
*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important;scroll-behavior:auto!important;caret-color:transparent!important}
*{content-visibility:visible!important}
.elementor-invisible{visibility:visible!important;opacity:1!important}
[data-aos]{opacity:1!important;transform:none!important}
.wow{visibility:visible!important}
body.dialog-prevent-scroll{overflow:auto!important}
`;

function buildCss(opts: CaptureOptions) {
  const hide = [
    ...(opts.hideCookies ? COOKIE_SELECTORS : []),
    ...opts.hideSelectors.split("\n").map((s) => s.trim()).filter(Boolean),
  ];
  return BASE_CSS + hide.map((s) => `${s}{display:none!important}`).join("\n");
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const bareHost = (h: string) => h.toLowerCase().replace(/^www\./, "");

/**
 * WP Rocket ("Delay JavaScript execution"), LiteSpeed, Perfmatters and FlyingPress
 * don't run a site's JavaScript until a real visitor moves the mouse, touches the
 * screen or presses a key. Until then: no carousels, no sliders, no Elementor lazy
 * backgrounds. So we behave like a visitor first, then wait for those scripts.
 */
async function actLikeAVisitor(page: Page, device: Device) {
  const x = Math.round(device.width / 2);
  const y = Math.min(300, Math.round(device.height / 2));
  await page.mouse.move(x, y).catch(() => {});
  await page.mouse.move(x + 40, y + 30, { steps: 4 }).catch(() => {});
  await page.mouse.wheel({ deltaY: 120 }).catch(() => {});
  await page.keyboard.press("Shift").catch(() => {});
  await page.evaluate(() => {
    for (const type of ["touchstart", "touchmove", "touchend"]) window.dispatchEvent(new Event(type));
  }).catch(() => {});
  // Park the mouse at the bottom-left edge so no menu stays open from hovering
  await page.mouse.move(0, device.height - 1).catch(() => {});
  await page.evaluate(() => scrollTo(0, 0)).catch(() => {});
  await page.waitForNetworkIdle({ idleTime: 400, timeout: 10_000 }).catch(() => {});
}

/**
 * Lazy-loading plugins keep the real image address in data-src / data-lazy-src
 * and swap it in when the image scrolls into view. Swap them all in now, and
 * mark Elementor containers as loaded so their background images appear.
 */
async function revealLazyContent(page: Page) {
  await page.evaluate(() => {
    const isPlaceholder = (src: string | null) =>
      !src || src.startsWith("data:") || /lazy|placeholder|blank\.(gif|png)/i.test(src);

    document.querySelectorAll<HTMLImageElement>("img").forEach((img) => {
      img.loading = "eager";
      const real = img.getAttribute("data-lazy-src") || img.getAttribute("data-src");
      const set = img.getAttribute("data-lazy-srcset") || img.getAttribute("data-srcset");
      if (real && isPlaceholder(img.getAttribute("src"))) {
        if (set) img.srcset = set;
        img.src = real;
      }
    });
    document.querySelectorAll<HTMLSourceElement>("picture source").forEach((s) => {
      const set = s.getAttribute("data-lazy-srcset") || s.getAttribute("data-srcset");
      if (set) s.srcset = set;
    });
    document.querySelectorAll<HTMLIFrameElement>("iframe").forEach((f) => {
      f.loading = "eager";
      const real = f.getAttribute("data-lazy-src") || f.getAttribute("data-src");
      if (real && (!f.getAttribute("src") || f.src === "about:blank")) f.src = real;
    });
    document.querySelectorAll<HTMLElement>("[data-bg], [data-lazy-background], [data-background-image], [data-bg-image]").forEach((el) => {
      const bg = el.getAttribute("data-bg") || el.getAttribute("data-lazy-background")
        || el.getAttribute("data-background-image") || el.getAttribute("data-bg-image");
      if (bg && !el.style.backgroundImage) el.style.backgroundImage = bg.startsWith("url(") ? bg : `url("${bg}")`;
    });
    // Elementor hides container backgrounds until .e-lazyloaded is added
    document.querySelectorAll(".e-con, .elementor-section, .elementor-column, [data-e-bg-lazyload]")
      .forEach((el) => el.classList.add("e-lazyloaded"));
    // lazysizes and similar libraries
    document.querySelectorAll(".lazyload, .lazy").forEach((el) => el.classList.add("lazyloaded"));
  }).catch(() => {});
}

/**
 * Waits for images, CSS background images and web fonts. On Vercel the CPU is
 * slower than on a desktop computer, so pages with 100+ lazy images need more
 * time: up to 15 seconds, then one more check for anything still loading.
 */
async function waitForVisuals(page: Page) {
  const pass = (timeoutMs: number) => page.evaluate(async (timeoutMs) => {
    const bgUrls = new Set<string>();
    const all = document.querySelectorAll<HTMLElement>("body *");
    for (let i = 0; i < all.length && bgUrls.size < 300; i++) {
      const bg = getComputedStyle(all[i]).backgroundImage;
      if (!bg || bg === "none") continue;
      for (const m of bg.matchAll(/url\(["']?(.*?)["']?\)/g)) if (!m[1].startsWith("data:")) bgUrls.add(m[1]);
    }
    const imgs = Array.from(document.images).filter((i) => i.getAttribute("src") || i.currentSrc);
    // Wait for downloads only. Decoding (turning files into pixels) happens slice by
    // slice right before each capture, so the whole page is never in memory at once.
    const ready = (img: HTMLImageElement) => new Promise<void>((r) => {
      if (img.complete) return r();
      img.addEventListener("load", () => r(), { once: true });
      img.addEventListener("error", () => r(), { once: true });
    });
    await Promise.race([
      Promise.all([
        document.fonts?.ready,
        ...imgs.map(ready),
        // Same URL again is served from memory, so this finishes when the background has arrived
        ...Array.from(bgUrls).map((u) => new Promise((r) => { const im = new Image(); im.onload = im.onerror = r; im.src = u; })),
      ]),
      new Promise((r) => setTimeout(r, timeoutMs)),
    ]);
    return Array.from(document.images).filter((i) => !i.complete).length;
  }, timeoutMs).catch(() => 0);

  const stillLoading = await pass(15_000);
  if (stillLoading > 0) await pass(5_000);
}

/**
 * Stops auto-playing carousels (Swiper, used by Elementor, and Slick) and puts them on
 * their first slide, so every screenshot of a page is the same and no slide is caught
 * halfway through a change. Runs after the page has been woken up, so they're set up.
 */
async function freezeCarousels(page: Page) {
  await page.evaluate(() => {
    type SwiperLike = { autoplay?: { stop?: () => void }; params?: { loop?: boolean }; slideToLoop?: (i: number, speed: number) => void; slideTo?: (i: number, speed: number) => void };
    document.querySelectorAll<HTMLElement & { swiper?: SwiperLike }>(".swiper, .swiper-container").forEach((el) => {
      const sw = el.swiper;
      if (!sw) return;
      try {
        sw.autoplay?.stop?.();
        if (sw.params?.loop && sw.slideToLoop) sw.slideToLoop(0, 0); else sw.slideTo?.(0, 0);
      } catch {}
    });
    const $ = (window as unknown as { jQuery?: (s: string) => { slick?: (cmd: string, ...a: unknown[]) => void; length: number } }).jQuery;
    if ($) { try { const sl = $(".slick-initialized"); if (sl.length) { sl.slick?.("slickPause"); sl.slick?.("slickGoTo", 0, true); } } catch {} }
  }).catch(() => {});
}

/**
 * Gets one screen ready to be photographed: decodes the <img> images and the CSS
 * background images in it (Elementor uses backgrounds a lot), then waits two frames
 * so Chrome has actually painted them. A fixed pause isn't enough: a background that
 * just came into view can still be unpainted and show up blank.
 */
async function decodeImagesBetween(page: Page, top: number, bottom: number) {
  await page.evaluate(async (top, bottom) => {
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect();
      const y = r.top + scrollY;
      return r.width > 0 && r.height > 0 && y < bottom && y + r.height > top;
    };
    const jobs: Promise<unknown>[] = Array.from(document.images).filter(visible).map((i) => i.decode().catch(() => {}));
    const seen = new Set<string>();
    document.querySelectorAll<HTMLElement>("body *").forEach((el) => {
      const bg = getComputedStyle(el).backgroundImage;
      if (!bg || bg === "none" || !bg.includes("url(") || !visible(el)) return;
      for (const m of bg.matchAll(/url\(["']?(.*?)["']?\)/g)) {
        const src = m[1];
        if (src.startsWith("data:") || seen.has(src)) continue;
        seen.add(src);
        const im = new Image();
        im.src = src; // already downloaded, so this is served from memory
        jobs.push(im.decode().catch(() => {}));
      }
    });
    await Promise.race([Promise.all(jobs), new Promise((r) => setTimeout(r, 4000))]);
    // Two frames: the first applies any change, the second guarantees it's painted
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  }, top, bottom).catch(() => {});
}

interface Slice { input: Buffer; top: number; left: number }

/**
 * Takes the page one screen at a time, like scrolling on a phone and taking a
 * screenshot of each screen. Chrome only has to draw what's on screen, so memory
 * stays flat no matter how long the page is. (Asking Chrome to draw the whole page
 * at once is what runs out of memory on long posts.)
 *
 * - Fixed elements (headers, chat buttons) show in the first screen only, the same
 *   way a full-page screenshot shows them.
 * - Sticky elements are switched to normal positioning so they don't repeat.
 */
async function captureSlices(page: Page, width: number, height: number, viewportHeight: number, dpr: number): Promise<Slice[]> {
  await page.evaluate(() => {
    const style = document.createElement("style");
    style.id = "pf-slice-style";
    style.textContent = "[data-pf-sticky]{position:relative!important;top:auto!important;bottom:auto!important}"
      + "html.pf-later-slice [data-pf-fixed]{visibility:hidden!important}";
    document.head.appendChild(style);
    document.querySelectorAll("body *").forEach((el) => {
      if (getComputedStyle(el).position === "sticky") el.setAttribute("data-pf-sticky", "");
    });
  }).catch(() => {});

  const slices: Slice[] = [];
  for (let y = 0; y < height; y += viewportHeight) {
    const h = Math.min(viewportHeight, height - y);
    await page.evaluate((y) => scrollTo(0, y), y);
    // Let scroll handlers (sticky headers) react; lazy images were already triggered by the scroll pass
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30)))).catch(() => {});
    await decodeImagesBetween(page, y, y + h);
    // Now that the site has reacted to the scroll, hide anything pinned to the screen
    // (a sticky header that turned "fixed" on scroll would otherwise repeat on every screen)
    if (y > 0) {
      await page.evaluate(() => {
        document.documentElement.classList.add("pf-later-slice");
        document.querySelectorAll("body *").forEach((el) => {
          const pos = getComputedStyle(el).position;
          if (pos === "fixed") el.setAttribute("data-pf-fixed", "");
          else if (pos === "sticky") el.setAttribute("data-pf-sticky", "");
        });
      }).catch(() => {});
    }
    const piece = await page.screenshot({
      type: "jpeg", quality: 92, clip: { x: 0, y, width, height: h }, optimizeForSpeed: true,
      // The slice is exactly the visible screen. Without this, Puppeteer resizes the page
      // for every photo, which makes Chrome lay out the whole page again (~200ms each)
      captureBeyondViewport: false,
    });
    slices.push({ input: Buffer.from(piece), top: Math.round(y * dpr), left: 0 });
  }

  await page.evaluate(() => {
    document.documentElement.classList.remove("pf-later-slice");
    document.getElementById("pf-slice-style")?.remove();
    scrollTo(0, 0);
  }).catch(() => {});
  return slices;
}

/** Joins the slices into one JPEG. sharp works on the compressed pieces, using little memory. */
function joinSlices(slices: Slice[], width: number, height: number, dpr: number, quality: number) {
  return sharp({ create: { width: Math.round(width * dpr), height: Math.round(height * dpr), channels: 3, background: "#ffffff" } })
    .composite(slices)
    .jpeg({ quality })
    .toBuffer();
}

export interface ShotResult {
  buffer: Uint8Array;
  width: number;
  height: number;
  truncated: boolean;
  /** Image addresses that failed to load on the live site (404s and similar) */
  broken: string[];
  /** HTTP status of the page itself, e.g. 404 when the page doesn't exist */
  httpStatus: number;
}

export async function captureShot(
  browser: Browser,
  { url, device, opts, heightLimit, login }: {
    url: string; device: Device; opts: CaptureOptions; heightLimit?: number;
    /** Staging login, only for the host that asked for it (see auth.ts) */
    login?: SiteLogin | null;
  },
): Promise<ShotResult> {
  const loginHeader = login ? authHeader(login) : null;
  // PF_TIMING=1 logs how long each phase took (Vercel → Logs), to find what's slow
  const t0 = Date.now(); let tPrev = t0; const timing: string[] = [];
  const mark = (label: string) => { const n = Date.now(); timing.push(`${label} ${n - tPrev}ms`); tPrev = n; };
  // Normally a fresh, isolated context per screenshot. In single-process mode
  // (serverless) contexts aren't possible, so use a tab and clear everything first.
  const context = singleProcess ? null : await browser.createBrowserContext();
  const page = context ? await context.newPage() : await browser.newPage();
  const siteHost = bareHost(new URL(url).hostname);
  const bustValue = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  try {
    // Start with an empty browser cache and no cookies, every time
    const cdp = await page.createCDPSession();
    await cdp.send("Network.clearBrowserCache").catch(() => {});
    await cdp.send("Network.clearBrowserCookies").catch(() => {});

    await page.setViewport({
      width: device.width,
      height: device.height,
      deviceScaleFactor: opts.retina ? 2 : 1,
      isMobile: device.mobile,
      hasTouch: device.mobile,
    });
    await page.setUserAgent({ userAgent: device.ua });
    await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: opts.dark ? "dark" : "light" }]);
    await page.setBypassCSP(true);
    await page.setBypassServiceWorker(true);

    // Every request the page makes passes through here
    await page.setRequestInterception(true);
    const handle = async (req: HTTPRequest) => {
      if (req.isInterceptResolutionHandled()) return;
      let u: URL;
      try { u = new URL(req.url()); } catch { return req.abort(); }
      if (u.protocol !== "http:" && u.protocol !== "https:") return req.continue();
      if (opts.blockAds && AD_HOSTS.test(u.hostname)) return req.abort("blockedbyclient");
      // Video and audio never show in a still image but can use hundreds of MB.
      // Video backgrounds fall back to their poster / fallback image.
      if (req.resourceType() === "media") return req.abort("blockedbyclient");
      if (!(await hostIsSafe(u.hostname))) return req.abort("blockedbyclient");

      // Skip caches: the site's own HTML, CSS and JS get a unique ?pf_nocache= value,
      // so Cloudflare, Nginx/RunCloud, LiteSpeed and WP Rocket can't answer from a
      // stored copy. The page itself still sees its normal URL.
      const sameSite = bareHost(u.hostname) === siteHost || u.hostname.endsWith("." + siteHost);
      const type = req.resourceType();
      const isMainPage = req.isNavigationRequest() && req.frame() === page.mainFrame();
      // Staging login: every file from the protected host needs it (HTML, CSS, JS, images),
      // and only that exact host gets it
      const withLogin = loginHeader && login && bareHost(u.hostname) === login.host;
      const bustThis = opts.noCache && sameSite && (type === "document" || type === "stylesheet" || type === "script");
      if (!bustThis && !withLogin) return req.continue();

      if (bustThis) u.searchParams.set("pf_nocache", bustValue);
      let headers: Record<string, string> | undefined;
      // Extra no-cache headers only on the page itself: adding them to other files
      // could trigger cross-origin checks that block fonts and scripts
      if (bustThis && isMainPage) headers = { ...req.headers(), "cache-control": "no-cache", pragma: "no-cache" };
      if (withLogin) headers = { ...(headers ?? req.headers()), authorization: loginHeader };
      return req.continue({ url: u.toString(), headers });
    };
    page.on("request", (req) => { handle(req).catch(() => {}); });

    // 1. Load the page
    const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 40_000 });
    mark("load");
    // A PDF, image or download link isn't a web page: say so instead of capturing a blank viewer
    const contentType = response?.headers()["content-type"] ?? "";
    if (contentType && !/html|xml/i.test(contentType)) {
      throw new Error(`NOT_A_PAGE:${contentType.split(";")[0]}`);
    }
    const httpStatus = response?.status() ?? 0;
    // Password-protected site: say so plainly instead of capturing the "401" page
    if (httpStatus === 401) throw new Error(login ? "AUTH_REJECTED" : "AUTH_REQUIRED");
    // "Quiet for 300ms" instead of 600ms: still waits as long as the page keeps loading things
    await page.waitForNetworkIdle({ idleTime: 300, timeout: 10_000 }).catch(() => {});
    mark("idle");

    // 2. Behave like a visitor so delayed JavaScript (carousels, sliders...) runs
    await actLikeAVisitor(page, device);
    mark("visitor");

    // 3. Settle animations, reveal lazy content
    await page.addStyleTag({ content: buildCss(opts) }).catch(() => {});
    await revealLazyContent(page);

    // 4. Scroll through the page so scroll-triggered content appears. Only as far as
    //    the screenshot will go (very long pages are cut at the height limit), and not
    //    at all when only the first screen is wanted.
    const scrollLimit = opts.fullPage ? (opts.retina ? MAX_HEIGHT / 2 : MAX_HEIGHT) : 0;
    if (scrollLimit > 0) {
      await page.evaluate(async (limit) => {
        // One screen per step with a short pause: lazy loaders start loading images
        // shortly before they come into view, so this is enough to trigger them all
        const step = Math.max(300, innerHeight);
        const end = Math.min(document.documentElement.scrollHeight, limit);
        for (let y = 0, n = 0; y < end && n < 100; y += step, n++) {
          scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 70));
        }
        scrollTo(0, 0);
      }, scrollLimit).catch(() => {});
    }
    mark("scroll");

    // 5. Anything added by JavaScript during the scroll gets revealed too, then wait for it all
    await revealLazyContent(page);
    await page.waitForNetworkIdle({ idleTime: 300, timeout: 6_000 }).catch(() => {});
    mark("idle2");
    await waitForVisuals(page);
    mark("visuals");
    await freezeCarousels(page);
    await page.evaluate(() => scrollTo(0, 0)).catch(() => {});
    await sleep(150 + opts.delay);
    mark("settle");

    // Set PF_DEBUG=1 (locally or in Vercel's environment variables) to log images
    // that still aren't ready at the moment of capture
    if (process.env.PF_DEBUG) {
      const report = await page.evaluate(() => {
        const imgs = Array.from(document.images);
        const bad = imgs.filter((i) => !i.complete || i.naturalWidth === 0 || (i.getAttribute("src") || "").startsWith("data:"));
        return { total: imgs.length, notReady: bad.length,
          examples: bad.slice(0, 6).map((i) => `${i.complete ? "done" : "loading"} ${i.naturalWidth}w ${(i.currentSrc || i.getAttribute("data-src") || "").slice(-70)}`) };
      }).catch(() => null);
      console.log("[pf-debug]", device.id, url, JSON.stringify(report));
    }

    // Images the site itself failed to deliver (missing files, 404s). Worth fixing on
    // the site, and it tells you a blank box in the screenshot isn't the tool's fault.
    const broken = await page.evaluate(() => [...new Set(Array.from(document.images)
      .filter((i) => i.complete && i.naturalWidth === 0 && i.currentSrc && !i.currentSrc.startsWith("data:"))
      .map((i) => i.currentSrc))].slice(0, 10)).catch(() => [] as string[]);

    // 6. Capture
    const pageHeight = await page.evaluate(() =>
      Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight ?? 0));
    // Retina doubles every pixel, so it gets half the height to stay within limits
    const maxHeight = Math.min(heightLimit ?? Infinity, opts.retina ? MAX_HEIGHT / 2 : MAX_HEIGHT);
    const height = opts.fullPage ? Math.min(pageHeight, maxHeight) : device.height;
    const clip = { x: 0, y: 0, width: device.width, height };

    const dpr = opts.retina ? 2 : 1;
    const slices = await captureSlices(page, clip.width, clip.height, device.height, dpr);
    mark("slices");
    // Very long pages can exceed the 4.5 MB response limit: re-encode at lower quality
    // until it fits (only the joining step repeats, not the capture)
    let quality = opts.quality;
    let buffer: Uint8Array = await joinSlices(slices, clip.width, clip.height, dpr, quality);
    while (buffer.byteLength > MAX_BYTES && quality > 40) {
      quality = Math.max(40, quality - 15);
      buffer = await joinSlices(slices, clip.width, clip.height, dpr, quality);
    }
    mark("join");
    if (process.env.PF_TIMING) console.log("[pf-timing]", device.id, url, `total ${Date.now() - t0}ms |`, timing.join(", "));
    if (buffer.byteLength > MAX_BYTES) {
      throw new Error("This page is too long for one image. Turn off Retina or full page and try again.");
    }

    return { buffer, width: device.width, height, truncated: opts.fullPage && pageHeight > maxHeight, broken, httpStatus };
  } finally {
    if (context) {
      await context.close().catch(() => {});
    } else {
      await page.close().catch(() => {});
    }
  }
}

export type FailureKind = "crash" | "too-big" | "navigated" | "other";

/**
 * Sorts errors by what to do about them:
 * - crash:     Chromium died (almost always out of memory): restart it and retry
 * - too-big:   the image was too large to produce: retry with a shorter capture
 * - navigated: the page reloaded or redirected itself mid-capture: just retry
 */
export function failureKind(err: unknown): FailureKind {
  const m = String((err as Error)?.message ?? err);
  if (/Target closed|Session closed|browser has disconnected|Connection closed|Page crashed|crashed|Browser closed/i.test(m)) return "crash";
  if (/Unable to capture screenshot|out of memory|Cannot allocate|Array buffer allocation|Invalid array length|pixel limit|too long for one image/i.test(m)) return "too-big";
  if (/Execution context was destroyed|frame was detached|Navigating frame|Cannot find context/i.test(m)) return "navigated";
  return "other";
}

export function friendlyError(err: unknown): string {
  const m = String((err as Error)?.message ?? err).split("\n")[0];
  if (m.startsWith("AUTH_REQUIRED")) return "This site is password-protected. Turn on \"Password-protected site\" and enter its login.";
  if (m.startsWith("AUTH_REJECTED")) return "The site rejected the login. Check the username and password.";
  if (m.startsWith("NOT_A_PAGE:")) {
    const type = m.slice(11);
    const kind = /pdf/.test(type) ? "a PDF file" : /image/.test(type) ? "an image file" : `a file (${type})`;
    return `This address is ${kind}, not a web page.`;
  }
  if (/ERR_NAME_NOT_RESOLVED/.test(m)) return "This domain could not be found.";
  if (/ERR_BLOCKED_BY_CLIENT/.test(m)) return "Blocked: this address points to a private network.";
  if (/ERR_CONNECTION_REFUSED|ERR_CONNECTION_RESET|ERR_CONNECTION_CLOSED/.test(m)) return "The website refused the connection.";
  if (/ERR_CERT|SSL/.test(m)) return "The website has an SSL certificate problem.";
  if (/ERR_ABORTED/.test(m)) return "This address is a file (like a PDF) that browsers download, not a web page.";
  if (/ERR_TOO_MANY_REDIRECTS/.test(m)) return "The website keeps redirecting in a loop.";
  if (/timeout|timed out/i.test(m)) return "The page took too long to load.";
  const kind = failureKind(err);
  if (kind === "crash") return "The browser crashed on this page, even after retrying with a shorter capture.";
  if (kind === "too-big") return "This page is too large to capture, even at a shorter height.";
  if (kind === "navigated") return "The page kept reloading itself during capture.";
  return `Could not capture this page (${m.slice(0, 90)}).`;
}
