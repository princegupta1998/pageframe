import "server-only";
import type { Browser, HTTPRequest, Page } from "puppeteer-core";
import type { Device } from "./devices";
import type { CaptureOptions } from "./options";
import { hostIsSafe } from "./guard";
import { authHeader, type SiteLogin } from "./auth";
import { singleProcess } from "./browser";
import sharp from "sharp";

// sharp keeps a cache of recent images and runs several threads by default. On a
// one-CPU server with 2 GB that only raises peak memory, so both are turned down.
sharp.cache(false);
sharp.concurrency(1);

// No normal height limit: every page is captured top to bottom. This is only a safety stop
// for "infinite scroll" pages, which keep loading more content and would never end.
const SAFETY_HEIGHT = Number(process.env.MAX_PAGE_HEIGHT) || 100_000;
// A JPEG can't be taller than 65,535 pixels (a limit of the format itself). Pages taller
// than this are delivered as consecutive parts (part 1, part 2...), still the complete page.
const PART_PIXELS = Math.min(60_000, Number(process.env.PF_PART_PIXELS) || 60_000);


// Ad networks and trackers slow pages down and make every screenshot different.
const AD_HOSTS = /(googlesyndication|doubleclick|googleadservices|google-analytics|googletagmanager|adservice\.google|amazon-adsystem|facebook\.net|connect\.facebook|hotjar|clarity\.ms|taboola|outbrain|mediavine|adthrive|raptive|ezoic|criteo|pubmatic|rubiconproject|openx|casalemedia|adnxs|scorecardresearch|quantserve|quantcount|moatads|sharethrough|33across|teads|yieldmo|smartadserver)/i;

const COOKIE_SELECTORS = [
  "#cookie-notice", "#cookie-law-info-bar", ".cli-modal", ".cky-consent-container", ".cky-overlay",
  "#cmplz-cookiebanner-container", ".cmplz-cookiebanner", "#moove_gdpr_cookie_info_bar",
  "#CybotCookiebotDialog", "#onetrust-consent-sdk", ".cc-window", ".cc-banner", "#cookie-consent",
  ".fc-consent-root", "#qc-cmp2-container", ".termly-styles-root", "#usercentrics-root",
  ".elementor-popup-modal", ".dialog-lightbox-widget", ".pum-overlay",
  // Consent services that put their banner outside <body> or in a sealed (closed) shadow
  // root, so their text can't be read: recognised by their IDs instead
  "#transcend-consent-manager", "#didomi-host", "[id^='sp_message_container']", "#iubenda-cs-banner",
  ".osano-cm-window", ".osano-cm-dialog", "#hs-eu-cookie-confirmation", "#cmpbox", "#cmpbox2", "#cmpwrapper",
  "#BorlabsCookieBox", "#cookiescript_injected", "#truste-consent-track", ".truste_box_overlay", "#ccc",
  "#termly-code-snippet-support", "#cookie-banner", "#cookie-bar", ".cookie-banner", ".cookie-consent",
  // "Sign in with Google" popup and the reCAPTCHA badge: not part of the page design
  "#credential_picker_container", "#credential_picker_iframe", "iframe[src*='accounts.google.com/gsi']", ".grecaptcha-badge",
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
 * Hides cookie and consent banners that aren't in the known list: anything pinned to the
 * screen (fixed or sticky) whose text is about cookies or consent. Also removes the
 * "scroll lock" some consent popups put on the page.
 */
async function hideConsentBanners(page: Page) {
  await page.evaluate((selectors) => {
    selectors.forEach((sel) => {
      try { document.querySelectorAll<HTMLElement>(sel).forEach((el) => el.style.setProperty("display", "none", "important")); } catch {}
    });
    // Consent wording, not just the word "cookies" (a recipe sidebar can mention cookies)
    const re = /(we|this (site|website)) uses? cookies|cookie (policy|settings|preferences|notice|consent)|accept (all )?cookies|\bconsent\b|\bgdpr\b|\bccpa\b|we value your privacy|privacy (settings|preferences|choices)|accept all|reject all|manage (preferences|cookies)/i;
    document.querySelectorAll<HTMLElement>("*").forEach((el) => {
      // Only things pinned to the screen (sticky sidebars are content, so they're left alone)
      if (getComputedStyle(el).position !== "fixed" || el.closest("header, nav")) return;
      const text = (el.innerText || "").slice(0, 600);
      if (!re.test(text) || !el.querySelector("button, a, [role=button]")) return;
      const r = el.getBoundingClientRect();
      // Banners and popups, not a whole page that happens to mention cookies
      if (r.height > innerHeight * 0.9 && r.width > innerWidth * 0.9 && text.length > 600) return;
      el.style.setProperty("display", "none", "important");
    });
  }, COOKIE_SELECTORS).catch(() => {});
}

/**
 * Many custom sites don't scroll the window: the content scrolls inside a box, the
 * <body> itself scrolls, or a smooth-scroll library moves the content with transforms.
 * Screenshots work by scrolling the window, so on those sites only the first screen
 * would show. This lets the page lay out at its full height so the window scrolls.
 * Pages that already scroll normally are left exactly as they are.
 */
async function unlockScrolling(page: Page): Promise<string> {
  // Smooth-scroll libraries (Lenis and others) keep moving the page back to their own
  // position. From here on only the tool scrolls: the page's own scroll calls do nothing.
  await page.evaluate(() => {
    const w = window as unknown as { __pfScroll?: (y: number) => void };
    if (w.__pfScroll) return;
    const native = window.scrollTo.bind(window);
    w.__pfScroll = (y: number) => native({ top: y, left: 0, behavior: "instant" as ScrollBehavior });
    const noop = () => {};
    window.scrollTo = noop as typeof window.scrollTo;
    window.scroll = noop as typeof window.scroll;
    window.scrollBy = noop as typeof window.scrollBy;
  }).catch(() => {});
  return page.evaluate(() => {
    const go = (y: number) => (window as unknown as { __pfScroll: (y: number) => void }).__pfScroll(y);
    // A box that holds the page: it scrolls by itself, or it fills the screen and clips
    // content taller than the screen (what smooth-scroll libraries do)
    const isPageBox = (el: HTMLElement) => {
      if (el.scrollHeight <= el.clientHeight + 40) return false;
      const scrollable = /(auto|scroll|overlay)/.test(getComputedStyle(el).overflowY);
      return scrollable ? el.clientHeight >= innerHeight * 0.6 : el.clientHeight >= innerHeight * 0.9;
    };
    const scrolls = () => {
      const before = scrollY;
      go(300);
      const moved = scrollY > 0;
      go(before);
      if (moved) return true;
      // The window can't scroll. Fine for a genuinely short page; not if content is hidden in a box
      return !Array.from(document.querySelectorAll<HTMLElement>("body, body *")).some(isPageBox);
    };
    if (scrolls()) return "window";

    const style = document.createElement("style");
    style.id = "pf-unlock";
    document.head.appendChild(style);

    // 1. A scroll lock on <html>/<body> (often left by popups)
    style.textContent = "html,body{height:auto!important;max-height:none!important;overflow:visible!important}";
    if (scrolls()) return "unlocked-root";

    // 2. The box that holds the page: the biggest element that scrolls, or failing that,
    //    the biggest clipped element (smooth-scroll libraries clip and move the content)
    let best: HTMLElement | null = null, bestScore = 0;
    document.querySelectorAll<HTMLElement>("body, body *").forEach((el) => {
      if (!isPageBox(el)) return;
      const scrollable = /(auto|scroll|overlay)/.test(getComputedStyle(el).overflowY);
      const score = el.scrollHeight * el.clientWidth * (scrollable ? 2 : 1);
      if (score > bestScore) { best = el; bestScore = score; }
    });
    const target = best as HTMLElement | null;
    if (!target) return "no-container";
    for (let el: HTMLElement | null = target; el && el !== document.documentElement; el = el.parentElement) {
      el.setAttribute("data-pf-unlock", "");
    }
    // Content moved by a smooth-scroll library: stop the movement
    Array.from(target.children).forEach((c) => {
      if ((c as HTMLElement).offsetHeight > innerHeight) c.setAttribute("data-pf-unlock-child", "");
    });
    style.textContent += "[data-pf-unlock]{height:auto!important;max-height:none!important;overflow:visible!important;position:relative!important;inset:auto!important;transform:none!important}"
      + "[data-pf-unlock-child]{transform:none!important;translate:none!important}";
    target.scrollTop = 0;
    return scrolls() ? "unlocked-container" : "stuck";
  }).catch(() => "error");
}

/** Finishes JavaScript animations so nothing is photographed halfway through fading in. */
async function finishAnimations(page: Page) {
  await page.evaluate(() => {
    try {
      document.getAnimations?.().forEach((a) => {
        const t = a.effect?.getTiming?.();
        if (t && t.iterations !== Infinity) { try { a.finish(); } catch {} }
      });
    } catch {}
    // GSAP (very common on custom sites): run its animations 20x faster
    const g = (window as unknown as { gsap?: { globalTimeline?: { timeScale?: (n: number) => void } } }).gsap;
    try { g?.globalTimeline?.timeScale?.(20); } catch {}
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
async function captureSlices(page: Page, width: number, height: number, viewportHeight: number, dpr: number): Promise<{ slices: Slice[]; height: number }> {
  await page.evaluate(() => {
    const style = document.createElement("style");
    style.id = "pf-slice-style";
    // Pinned elements are hidden with opacity (not visibility): a child that sets its own
    // visibility would still show, which repeated some cookie bars on every screen
    style.textContent = "[data-pf-sticky]{position:relative!important;top:auto!important;bottom:auto!important}"
      + "html.pf-later-slice [data-pf-fixed]{opacity:0!important;pointer-events:none!important}";
    document.head.appendChild(style);
    document.querySelectorAll("body *").forEach((el) => {
      if (getComputedStyle(el).position === "sticky") el.setAttribute("data-pf-sticky", "");
    });
  }).catch(() => {});

  const slices: Slice[] = [];
  let total = 0;
  for (let y = 0; y < height; y += viewportHeight) {
    let h = Math.min(viewportHeight, height - y);
    // Where the page really scrolled to: near the end it can stop short of y
    const scrollToY = (y: number) => page.evaluate((y) => {
      const go = (window as unknown as { __pfScroll?: (y: number) => void }).__pfScroll ?? ((y: number) => scrollTo(0, y));
      go(y);
      return Math.round(scrollY);
    }, y);
    let actual = await scrollToY(y);
    if (actual < y) {
      const visible = actual + viewportHeight - y;
      if (visible <= 0) break; // the page is shorter than it first measured: we're done
      h = Math.min(h, visible);
    }
    // Let scroll handlers (sticky headers) react; lazy images were already triggered by the scroll pass
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30)))).catch(() => {});
    await finishAnimations(page);
    await decodeImagesBetween(page, y, y + h);
    // Now that the site has reacted to the scroll, hide anything pinned to the screen
    // (a sticky header that turned "fixed" on scroll would otherwise repeat on every screen)
    if (y > 0) {
      await page.evaluate(() => {
        document.documentElement.classList.add("pf-later-slice");
        // The whole document: some widgets attach themselves to <html>, outside <body>
        document.querySelectorAll("html *").forEach((el) => {
          const pos = getComputedStyle(el).position;
          if (pos === "fixed") {
            el.setAttribute("data-pf-fixed", "");
            // Inline and important: some widgets (Google sign-in) force their own visibility
            (el as HTMLElement).style.setProperty("opacity", "0", "important");
          }
          else if (pos === "sticky") el.setAttribute("data-pf-sticky", "");
        });
      }).catch(() => {});
    }
    // Check the real position again right before the photo: a script may have moved it
    actual = await page.evaluate(() => Math.round(scrollY));
    if (actual !== y && actual < y + h && y < actual + viewportHeight) {
      actual = await scrollToY(y); // one more try
    }
    // Photograph only what is really on screen, at its true place in the page
    let top = Math.max(y, actual);
    let bottom = Math.min(y + h, actual + viewportHeight);
    if (bottom <= top) { top = actual; bottom = Math.min(actual + viewportHeight, height); }
    if (bottom <= top) break;
    const piece = await page.screenshot({
      type: "jpeg", quality: 92, clip: { x: 0, y: top, width, height: bottom - top }, optimizeForSpeed: true,
      // The slice is exactly the visible screen. Without this, Puppeteer resizes the page
      // for every photo, which makes Chrome lay out the whole page again (~200ms each)
      captureBeyondViewport: false,
    });
    slices.push({ input: Buffer.from(piece), top: Math.round(top * dpr), left: 0 });
    total = Math.max(total, bottom);
  }

  await page.evaluate(() => {
    document.documentElement.classList.remove("pf-later-slice");
    document.getElementById("pf-slice-style")?.remove();
    ((window as unknown as { __pfScroll?: (y: number) => void }).__pfScroll ?? ((y: number) => scrollTo(0, y)))(0);
  }).catch(() => {});
  return { slices, height: total };
}

/**
 * Joins the screen-sized slices into JPEG images at full quality. Normally that's one
 * image; a page taller than a JPEG can hold is split into parts at slice boundaries,
 * so nothing is cut and the parts line up exactly when placed one under the other.
 */
async function joinSlices(slices: Slice[], width: number, height: number, dpr: number, quality: number, slicePx: number) {
  const W = Math.round(width * dpr);
  const H = Math.round(height * dpr);
  const partPx = Math.max(slicePx, Math.floor(PART_PIXELS / slicePx) * slicePx);
  const parts: { buffer: Uint8Array; height: number }[] = [];
  for (let start = 0; start < H; start += partPx) {
    const h = Math.min(partPx, H - start);
    const inPart = slices.filter((s) => s.top >= start && s.top < start + h).map((s) => ({ ...s, top: s.top - start }));
    const buffer = await sharp({ create: { width: W, height: h, channels: 3, background: "#ffffff" } })
      .composite(inPart)
      .jpeg({ quality })
      .toBuffer();
    parts.push({ buffer, height: Math.round(h / dpr) });
  }
  return parts;
}

export interface ShotResult {
  /** Usually one image; very tall pages come as several parts, top to bottom */
  parts: { buffer: Uint8Array; height: number }[];
  width: number;
  height: number;
  /** Only true for endless (infinite-scroll) pages that hit the safety stop */
  truncated: boolean;
  /** Image addresses that failed to load on the live site (404s and similar) */
  broken: string[];
  /** HTTP status of the page itself, e.g. 404 when the page doesn't exist */
  httpStatus: number;
}

export async function captureShot(
  browser: Browser,
  { url, device, opts, login }: {
    url: string; device: Device; opts: CaptureOptions;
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

    // Bot protection ("Just a moment...", "Verify you are human"): these checks often pass
    // on their own after a few seconds, so wait for that before giving up
    const isBotWall = () => page.evaluate(() => {
      const t = document.title || "";
      return /^(just a moment|attention required|access denied|please wait|verifying|checking your browser|ddos-guard|security check)/i.test(t)
        || !!document.querySelector("#challenge-form, #cf-challenge-running, .cf-browser-verification, #challenge-stage, iframe[src*='challenges.cloudflare.com']:not([data-pf-ok])")
          && document.body.innerText.length < 2000;
    }).catch(() => false);
    if (await isBotWall()) {
      const cleared = await page.waitForFunction(() => {
        const t = document.title || "";
        return !/^(just a moment|attention required|access denied|please wait|verifying|checking your browser|ddos-guard|security check)/i.test(t)
          && !document.querySelector("#challenge-form, #cf-challenge-running, .cf-browser-verification, #challenge-stage");
      }, { timeout: 15_000, polling: 500 }).then(() => true).catch(() => false);
      if (!cleared) throw new Error("BOT_WALL");
      await page.waitForNetworkIdle({ idleTime: 300, timeout: 8_000 }).catch(() => {});
    }

    // 2. Behave like a visitor so delayed JavaScript (carousels, sliders...) runs
    await actLikeAVisitor(page, device);
    mark("visitor");

    // 3. Settle animations, reveal lazy content
    await page.addStyleTag({ content: buildCss(opts) }).catch(() => {});
    await revealLazyContent(page);
    if (opts.hideCookies) await hideConsentBanners(page);
    await finishAnimations(page);
    const scrollMode = await unlockScrolling(page);
    mark(`unlock:${scrollMode}`);

    // 4. Scroll through the page so scroll-triggered content appears. Only as far as
    //    the screenshot will go (very long pages are cut at the height limit), and not
    //    at all when only the first screen is wanted.
    const scrollLimit = opts.fullPage ? SAFETY_HEIGHT : 0;
    if (scrollLimit > 0) {
      await page.evaluate(async (limit) => {
        // One screen per step with a short pause: lazy loaders start loading images
        // shortly before they come into view, so this is enough to trigger them all
        const step = Math.max(300, innerHeight);
        const end = Math.min(document.documentElement.scrollHeight, limit);
        const go = (window as unknown as { __pfScroll?: (y: number) => void }).__pfScroll ?? ((y: number) => scrollTo(0, y));
        for (let y = 0, n = 0; y < end && n < 100; y += step, n++) {
          go(y);
          await new Promise((r) => setTimeout(r, 70));
        }
        go(0);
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
    const height = opts.fullPage ? Math.min(pageHeight, SAFETY_HEIGHT) : device.height;
    const clip = { x: 0, y: 0, width: device.width, height };

    const dpr = opts.retina ? 2 : 1;
    const { slices, height: capturedHeight } = await captureSlices(page, clip.width, clip.height, device.height, dpr);
    mark("slices");
    // Full quality, always: the image is streamed back, so there's no size limit to squeeze under
    const parts = await joinSlices(slices, clip.width, capturedHeight, dpr, opts.quality, Math.round(device.height * dpr));
    mark("join");
    if (process.env.PF_TIMING) console.log("[pf-timing]", device.id, url, `total ${Date.now() - t0}ms |`, timing.join(", "));

    return { parts, width: device.width, height: capturedHeight, truncated: opts.fullPage && pageHeight > SAFETY_HEIGHT, broken, httpStatus };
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
  if (m.startsWith("BOT_WALL")) return "This site's bot protection blocked the screenshot (it shows a \"verify you are human\" check to automated browsers).";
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
