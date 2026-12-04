# PageFrame

Free, public website screenshot tool. Paste any URL, pick devices, get full-page
screenshots of every page, download them all as a ZIP. No sign-up, nothing stored.

**Stack:** Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Puppeteer + @sparticuz/chromium · fflate
**Hosting:** Vercel (free Hobby plan works)

## Deploy to Vercel (free, no card)

1. Push this folder to a GitHub repository.
2. Go to vercel.com → sign in with GitHub → **Add New → Project** → pick the repository.
3. Click **Deploy**. No settings to change.
4. Done. Your tool is live at `your-project.vercel.app`. Add your own domain under
   **Settings → Domains** if you like.

Every `git push` redeploys automatically.

## Run on your own computer

    npm install
    npm run dev
    npm test          # unit tests

Open http://localhost:3000. It uses the Chrome or Edge already installed on your computer.
If it can't find it, set `CHROME_PATH` in `.env.local` to your browser's .exe path.

## How it works

```
Browser (your visitor)                      Vercel
─────────────────────                       ──────
1. Lists the pages to capture  ──────────►  /api/discover  (WordPress mode only)
2. Asks for screenshots, 3 at a time ────►  /api/shot      one screenshot per request
3. Keeps the images in memory  ◄─ JPEG ───  (Chromium, reused while the server is warm)
4. Builds the ZIP itself
```

Each screenshot is one short request (about 4 to 10 seconds), so it fits comfortably inside
Vercel's function limits. The server keeps nothing: no database, no files, no accounts.

## How screenshots stay accurate

Real visitors see a page after it has fully woken up. A headless browser doesn't, unless it acts like one:

- **Delayed JavaScript:** WP Rocket, LiteSpeed, Perfmatters and FlyingPress wait for a mouse move,
  touch or key press before running the site's JavaScript. The tool moves the mouse, scrolls the
  wheel and taps a key first, then waits, so carousels, sliders and Elementor widgets start.
- **Screen by screen:** the page is scrolled one screen at a time and each screen is photographed,
  then the photos are joined with sharp. Chrome only draws what's on screen, so memory stays flat on
  long posts, and every image has been on screen (and therefore drawn) before it's photographed.
  If Chrome crashes, it's restarted and the full page is captured again. A partial screenshot
  is never returned: if it still fails, the tile shows an error with a Retry button.
- **No height limit:** every page is captured top to bottom at the chosen quality. The image is
  streamed back, so Vercel's 4.5 MB response limit doesn't apply. A JPEG can't be taller than
  65,535 pixels, so the rare page taller than ~60,000 pixels is saved as `part-1`, `part-2`...
  which line up exactly. Endless (infinite-scroll) pages stop at a 100,000px safety limit.
- **Lazy loading:** `data-src` / `data-lazy-src` images, lazy iframes and Elementor lazy backgrounds
  are switched on, then the page is scrolled slowly and every image and background is waited for.
- **Animations:** finished instantly; Elementor, AOS and WOW.js entrance animations are shown.
- **content-visibility:auto** is turned off, so off-screen sections aren't left blank.
- **Page problems are flagged:** pages that answer 404/403/500, PDF or image links, and WordPress
  pages a site doesn't have ("not on the site") are shown clearly instead of as blank captures.
- **Broken images:** images the site itself fails to deliver (404s) are listed on the tile, in the
  viewer and in `report.csv`, so a blank box can be traced to the site instead of the tool.
- **Fonts:** Vercel's Chromium has only one font. `/fonts` adds Arial/Times/Courier look-alikes with
  the same widths, emoji and Hindi, so text wraps the way real visitors see it.

## Password-protected (staging) sites

Tick **Password-protected site** and enter the login (HTTP Basic Auth: the browser's own login box).
For different logins per site, put them in the address: `https://user:pass@staging.site.com`.

- The login is only sent to a site that answers "401 password required", never to other sites in
  the run or to third-party files on the page.
- It's never saved: not in the browser, not on the server. The username is remembered, the password isn't.

## Retrying

A failed screenshot has its own **Retry** button, and **Retry failed (N)** retries all of them
(including ones left over after **Stop**). **Retake** in the viewer re-captures one screenshot;
if the retake fails, the old image is kept.

## Skipping caches

With "Skip all caches" on (default), the site's own HTML, CSS and JS are requested with a unique
`?pf_nocache=` value, and the page itself also gets `Cache-Control: no-cache`. Cloudflare,
RunCloud/Nginx, LiteSpeed and WP Rocket store pages by full URL, so none of them has a copy and
WordPress builds the page fresh. The browser cache and cookies are also cleared before every screenshot.

Limits: a cache set to ignore query strings (for example Cloudflare's "Ignore query string" cache
level) still answers from its copy, and so does a site that redirects unknown parameters away.

## Production checklist

1. **Set a team passcode**: Vercel → Settings → Environment Variables → `PAGEFRAME_PASSCODE`, then redeploy.
   Without it, anyone with the link can use up the monthly free allowance.
2. **Optional rate limit**: Vercel → Firewall → add a rate-limit rule for `/api/shot`
   (e.g. 300 requests per 10 minutes per IP). The built-in limit is per server instance only.
3. **Uptime monitor**: point a free monitor (e.g. UptimeRobot) at `/api/health`.
4. **Commercial use**: Vercel's Hobby plan is for non-commercial use. A team using it for client
   work should be on Pro.
5. **Before every deploy**: `npm test` (unit tests) and `npm run build`.

## Speed

Each screenshot waits for the page to actually be ready instead of fixed pauses, scrolls only as
far as the screenshot goes, photographs each screen without re-laying out the page, and freezes
carousels on their first slide (so results are the same every time). Measured on one CPU core:
30 to 50% faster per screenshot than the previous version, and the page requests 6 at a time.
Untick "Capture the whole page" for a quick first-screen check (~5 seconds).

## Settings (optional environment variables)

| Variable | Default | What it does |
|---|---|---|
| `NEXT_PUBLIC_APP_NAME` | PageFrame | Name in the header and browser tab |
| `NEXT_PUBLIC_MAX_SITES` | 20 | Websites per run |
| `NEXT_PUBLIC_MAX_SHOTS` | 150 | Screenshots per run |
| `SHOTS_PER_IP_PER_10_MIN` | 120 | Speed bump per visitor (per server instance) |
| `MAX_PAGE_HEIGHT` | 100000 | Safety stop for endless (infinite-scroll) pages only, in pixels |
| `CHROME_PATH` | auto | Local Chrome path, for `npm run dev` only |
| `SHOTS_PER_INSTANCE` | 1 on Vercel, 2 locally | Screenshots running at once in one server instance |
| `PAGEFRAME_PASSCODE` | off | Team passcode. When set, the tool asks for it once per browser; nobody without it can take screenshots |
| `NEXT_PUBLIC_PARALLEL` | 6 | Screenshots requested at the same time by the page |
| `PF_TIMING` | off | Set to `1` to log how long each capture step took (Vercel → Logs) |
| `PF_DEBUG` | off | Set to `1` to log images that aren't ready at capture time (Vercel → Logs) |

Set them in Vercel under **Settings → Environment Variables**, then redeploy.

## Free plan limits to know about

Vercel's free Hobby plan includes 4 hours of active CPU per month. A screenshot uses
roughly 3 to 6 seconds of CPU, so expect around **2,000 to 4,000 screenshots a month** for free.
If the free usage runs out, Vercel pauses the functions until the next month; you are never
charged on Hobby. The Hobby plan is for non-commercial use; move to Pro if you start charging.

For a stricter limit per visitor, add a rate-limit rule in Vercel under **Firewall**.

## Security

- Every address the page loads is checked, so nobody can screenshot private or internal networks.
- Ads and trackers are blocked by default.
- Each screenshot starts with no cookies from any other visitor.

## Project layout

    src/app/page.tsx                 the page
    src/components/screenshot-app.tsx  form + capture queue (runs in the browser)
    src/components/results.tsx       results grid, viewer, ZIP download
    src/app/api/shot/route.ts        takes one screenshot
    src/app/api/discover/route.ts    finds WordPress key pages
    src/lib/capture.ts               screenshot logic (lazy images, animations, popups)
    src/lib/browser.ts               starts Chromium (serverless or local)
    src/lib/guard.ts                 blocks private network addresses
    src/lib/devices.ts               device profiles
    fonts/                           extra fonts for Vercel's Chromium
