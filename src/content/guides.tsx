import Link from "next/link";
import type { ReactNode } from "react";

export interface Guide { slug: string; title: string; description: string; updated: string; body: ReactNode }

const Tool = ({ children }: { children: ReactNode }) => <Link href="/">{children}</Link>;

export const GUIDES: Guide[] = [
  {
    slug: "how-to-take-a-full-page-screenshot",
    title: "How to take a full-page screenshot in any browser",
    description: "Step-by-step: full-page screenshots in Chrome, Edge, Firefox and Safari, on iPhone and Android, and when an online tool is the better choice.",
    updated: "21 December 2026",
    body: (
      <>
        <p>A normal screenshot only captures what fits on your screen. A <strong>full-page screenshot</strong> captures the whole page, from the header down to the footer, as one tall image. Every major browser can do this, but the option is often hidden. Here's where to find it.</p>

        <h2>Google Chrome (Windows, Mac, Linux)</h2>
        <p>Chrome has a full-page capture built into its developer tools:</p>
        <ol>
          <li>Open the page and press <kbd>F12</kbd> (or <kbd>Cmd</kbd>+<kbd>Option</kbd>+<kbd>I</kbd> on a Mac) to open DevTools.</li>
          <li>Press <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd> (<kbd>Cmd</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd> on a Mac) to open the command menu.</li>
          <li>Type <em>full size</em> and choose <strong>Capture full size screenshot</strong>. A PNG downloads.</li>
        </ol>
        <p>To capture a phone layout, click the device icon in DevTools first, pick a device, then run the same command.</p>

        <h2>Microsoft Edge</h2>
        <p>Edge is built on the same engine as Chrome, so the same steps work: open DevTools with <kbd>F12</kbd>, open the command menu with <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd>, and run <strong>Capture full size screenshot</strong>.</p>

        <h2>Firefox</h2>
        <ol>
          <li>Right-click an empty part of the page and choose <strong>Take Screenshot</strong> (or press <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>S</kbd>).</li>
          <li>Click <strong>Save full page</strong> in the top-right corner, then download or copy it.</li>
        </ol>

        <h2>Safari on a Mac</h2>
        <ol>
          <li>Turn on the Develop menu: <strong>Safari → Settings → Advanced → Show features for web developers</strong>.</li>
          <li>Open the page, then <strong>Develop → Show Web Inspector</strong>.</li>
          <li>In the Elements tab, right-click the <code>&lt;html&gt;</code> line and choose <strong>Capture Screenshot</strong>.</li>
        </ol>

        <h2>iPhone and iPad (Safari)</h2>
        <ol>
          <li>Take a normal screenshot (side button + volume up, or top button + volume up on iPad).</li>
          <li>Tap the preview that appears in the corner.</li>
          <li>Choose <strong>Full Page</strong> at the top, then tap <strong>Done → Save PDF to Files</strong>.</li>
        </ol>
        <p>Note that this saves a PDF, not an image.</p>

        <h2>Android</h2>
        <p>Many Android phones, including Samsung and Pixel models, offer a scrolling screenshot: take a normal screenshot, then tap <strong>Capture more</strong> or <strong>Scroll capture</strong> in the toolbar that appears. The exact name depends on the phone.</p>

        <h2>When the built-in options fall short</h2>
        <p>Browser screenshots work well for a quick capture of one page, but they have limits:</p>
        <ul>
          <li><strong>One page, one device at a time.</strong> Checking ten pages on three devices means thirty manual captures.</li>
          <li><strong>Missing images.</strong> Images that load as you scroll (lazy loading) often appear as empty boxes in the lower part of the capture.</li>
          <li><strong>Cookie banners and chat bubbles</strong> end up in the image.</li>
          <li><strong>Phone captures need a phone</strong>, or careful DevTools setup, to get a true mobile layout.</li>
        </ul>
        <p>An online tool like <Tool>{`this free screenshot tool`}</Tool> takes care of these: it captures the full page on several devices at once, scrolls through the page so lazy images load, hides banners, and can capture every page of a site from its sitemap.</p>
      </>
    ),
  },
  {
    slug: "why-screenshots-come-out-blank",
    title: "Why full-page screenshots come out blank or broken (and how to fix it)",
    description: "Blank sections, missing images, repeated headers and cut-off pages: the eight real reasons full-page screenshots go wrong, and how to avoid each one.",
    updated: "21 December 2026",
    body: (
      <>
        <p>You take a full-page screenshot and something is off: half the images are grey boxes, a section is empty, the header appears five times, or the image stops halfway down. These problems have specific causes. Knowing them helps you fix them, or choose a tool that already does.</p>

        <h2>1. Lazy-loaded images</h2>
        <p>To load faster, most sites only download an image when it's about to scroll into view. A screenshot taken without scrolling captures the placeholders instead. Speed plugins such as WP Rocket and LiteSpeed Cache, and the browser's own <code>loading=&quot;lazy&quot;</code>, all work this way.</p>
        <p><strong>Fix:</strong> scroll slowly to the bottom of the page and back up before capturing, then wait for the images to finish loading.</p>

        <h2>2. Entrance animations</h2>
        <p>Many designs fade or slide sections in as you scroll. Until that happens, the section is invisible (often <code>opacity: 0</code>). Page builders like Elementor, and libraries like AOS and GSAP, are common sources. A screenshot taken too early shows empty space where the content should be.</p>
        <p><strong>Fix:</strong> trigger the animations by scrolling, and make sure they've finished before capturing.</p>

        <h2>3. Scripts that wait for a real visitor</h2>
        <p>Some performance settings, like &quot;Delay JavaScript execution&quot; in WP Rocket, don't run a site's scripts until someone moves the mouse, touches the screen or presses a key. Automated browsers do none of those, so sliders, carousels and other script-driven parts never start.</p>
        <p><strong>Fix:</strong> move the mouse and scroll the wheel before capturing, so the site believes a visitor has arrived.</p>

        <h2>4. Cookie banners and popups</h2>
        <p>Consent banners, newsletter popups and &quot;Sign in with Google&quot; prompts sit on top of the page. In a full-page capture they can cover content, or even repeat down the page.</p>
        <p><strong>Fix:</strong> accept or close them first, or hide them before capturing.</p>

        <h2>5. Sticky headers that repeat</h2>
        <p>A header that stays at the top while you scroll can show up again and again in a tall screenshot, every time the capture moves down a screen.</p>
        <p><strong>Fix:</strong> show fixed and sticky elements only once, at the top.</p>

        <h2>6. Pages that don't scroll the normal way</h2>
        <p>Some custom sites put the whole page inside a scrolling box, or use smooth-scroll libraries that move the content with animations instead of scrolling the window. Most screenshot methods only scroll the window, so they capture the first screen and nothing else, or the same screen over and over.</p>
        <p><strong>Fix:</strong> let the page lay out at its full height before capturing. Good screenshot tools detect these layouts automatically.</p>

        <h2>7. Old cached versions</h2>
        <p>If you just changed a site, a CDN or caching plugin may still be serving the old version. Your screenshot then shows a page that no longer exists.</p>
        <p><strong>Fix:</strong> purge the cache, or request the page in a way that bypasses it.</p>

        <h2>8. Bot protection</h2>
        <p>Sites behind services like Cloudflare sometimes show a &quot;verify you are human&quot; page to automated browsers. The screenshot then shows the check instead of the site. There's no reliable way around this other than capturing from a normal browser on your own computer.</p>

        <h2>The short version</h2>
        <p>Most broken screenshots come from capturing too early, before the page has really finished loading. <Tool>This screenshot tool</Tool> handles the first seven problems automatically: it acts like a visitor, scrolls through the page, waits for images, finishes animations, hides banners and pinned elements, adapts to unusual scrolling, and skips caches. For the eighth, it tells you clearly when a site's bot protection blocked it.</p>
      </>
    ),
  },
  {
    slug: "responsive-design-testing-checklist",
    title: "Responsive design testing: a practical screenshot checklist",
    description: "Which screen sizes to test, what to check on every page type, and how to review a whole site on desktop, tablet and phone without missing problems.",
    updated: "21 December 2026",
    body: (
      <>
        <p>A site can look perfect on your laptop and fall apart on a phone. Screenshots are the fastest way to see every layout side by side, before your visitors do. This checklist covers which sizes to test, what to look for, and how to review a whole site efficiently.</p>

        <h2>Which screen sizes to test</h2>
        <p>You don't need dozens of devices. These widths cover the layouts most sites switch between:</p>
        <ul>
          <li><strong>390 px</strong>: a typical iPhone. The most important mobile size.</li>
          <li><strong>412 px</strong>: a typical Android phone. Catches layouts that only just fit at 390.</li>
          <li><strong>1024 px</strong>: tablets, and the widest tablet layout in many themes and page builders.</li>
          <li><strong>1280 px</strong>: a small laptop.</li>
          <li><strong>1440 px</strong>: a common desktop width, and what most designs are made at.</li>
          <li><strong>1920 px</strong>: large monitors. Checks that the design doesn't stretch awkwardly.</li>
        </ul>
        <p>If your theme uses custom breakpoints, also test one pixel either side of each, where layouts tend to break.</p>

        <h2>What to check on every page</h2>
        <ul>
          <li><strong>Header and menu</strong>: does the logo fit? Does the menu turn into a mobile menu at the right width?</li>
          <li><strong>Hero section</strong>: is the headline readable, and is the main button visible without scrolling on a phone?</li>
          <li><strong>Images</strong>: none missing, stretched or cropped in a way that hides the subject.</li>
          <li><strong>Text</strong>: no overlapping, no lines running off the screen, sizes still readable on a phone.</li>
          <li><strong>Side-by-side content</strong>: columns should stack neatly on mobile, in a sensible order.</li>
          <li><strong>Forms and buttons</strong>: big enough to tap, and not hidden behind a sticky bar.</li>
          <li><strong>Footer</strong>: links readable and not crammed together.</li>
          <li><strong>Horizontal scrolling</strong>: a page wider than the phone screen usually means one element is too wide.</li>
        </ul>

        <h2>Page types worth checking</h2>
        <p>Different templates break in different ways. At minimum, check the home page, one of each main template (a service or product page, a blog post, a category or archive page), the contact page with its form, and legal pages, which often use a plain template nobody has looked at on mobile.</p>

        <h2>Reviewing a whole site</h2>
        <p>Checking every page by hand doesn't scale. A faster approach:</p>
        <ol>
          <li>Capture the key pages (or the whole sitemap) on phone, tablet and desktop in one run.</li>
          <li>Scroll through the results device by device, looking at the same section across pages. Problems stand out when you compare like with like.</li>
          <li>Note each issue with the page, device and section.</li>
          <li>After fixing, capture again and compare.</li>
        </ol>
        <p>With <Tool>this free tool</Tool>, choose &quot;Key pages&quot; or &quot;All pages&quot;, select your devices, and download everything as one ZIP sorted by site, device and page. The report included in the ZIP also flags broken images and pages that return errors.</p>

        <h2>Before and after a launch</h2>
        <p>Take a full set of screenshots before a big change and again after. Comparing the two is the quickest way to catch something that broke by accident, like a plugin update that changed spacing or a menu that stopped collapsing on mobile.</p>
      </>
    ),
  },
];

export const getGuide = (slug: string) => GUIDES.find((g) => g.slug === slug);
