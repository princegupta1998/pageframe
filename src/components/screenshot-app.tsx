"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { DEVICES, DEFAULT_DEVICES, getDevice } from "@/lib/devices";
import { DEFAULT_OPTIONS, type CaptureOptions } from "@/lib/options";
import { normalizeUrl, hostOf, slugFromUrl, pageKey } from "@/lib/url";
import type { Run, Shot } from "./results";

// Results (and the ZIP code inside it) load only once a capture starts: a lighter first page
const Results = dynamic(() => import("./results"), { ssr: false });

const MAX_SITES = Number(process.env.NEXT_PUBLIC_MAX_SITES) || 20;
const MAX_SHOTS = Number(process.env.NEXT_PUBLIC_MAX_SHOTS) || 150;
// Screenshots requested at the same time. Each request runs on its own server on Vercel,
// so more in parallel means a run finishes sooner without making each screenshot slower.
const PARALLEL = Number(process.env.NEXT_PUBLIC_PARALLEL) || 6;
const MAX_SITEMAP_PAGES = Number(process.env.NEXT_PUBLIC_MAX_SITEMAP_PAGES) || 50;
const KEY_PAGE_COUNT = 9; // at most: home + about, services, pricing, contact, blog, post, privacy, terms

type Mode = "urls" | "key" | "sitemap";

let nextId = 0;
const uid = () => `s${++nextId}`;

/** Run async work over a list, at most `limit` at a time. */
async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k]); }
  }));
  return out;
}

interface Login { username: string; password: string }

// ---- Bot protection (Cloudflare Turnstile), only when a site key is configured.
// The check loads on the first "Take screenshots" click, not with the page, and most
// visitors never see a challenge. Passing gives a 30-minute pass sent with each request.
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";
let humanPass = "";
let passExpires = 0;
const apiHeaders = () => ({ "Content-Type": "application/json", ...(humanPass ? { "x-pf-pass": humanPass } : {}) });

type TurnstileApi = {
  render: (el: HTMLElement, o: Record<string, unknown>) => string;
  remove: (id: string) => void;
};
let turnstileScript: Promise<void> | null = null;
function loadTurnstile() {
  turnstileScript ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { turnstileScript = null; reject(new Error("The human check couldn't load. Check your connection.")); };
    document.head.appendChild(s);
  });
  return turnstileScript;
}

/** Makes sure this browser has a valid pass, running the check if needed. */
async function ensureHuman(box: HTMLElement | null): Promise<void> {
  if (!SITE_KEY || (humanPass && Date.now() < passExpires - 60_000)) return;
  if (!box) throw new Error("The human check couldn't start.");
  await loadTurnstile();
  const ts = (window as unknown as { turnstile: TurnstileApi }).turnstile;
  const token = await new Promise<string>((resolve, reject) => {
    box.innerHTML = "";
    const id = ts.render(box, {
      sitekey: SITE_KEY,
      appearance: "interaction-only", // only shows something if Cloudflare needs a click
      callback: (t: string) => { resolve(t); setTimeout(() => ts.remove(id), 0); },
      "error-callback": () => reject(new Error("The human check didn't pass. Please try again.")),
      "timeout-callback": () => reject(new Error("The human check timed out. Please try again.")),
    });
  });
  const res = await fetch("/api/human", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.pass) throw new Error(data.error || "The human check didn't pass. Please try again.");
  humanPass = data.pass;
  passExpires = data.expires;
}
let humanBox: HTMLElement | null = null;

async function requestShot(s: Shot, options: CaptureOptions, login: Login | null): Promise<Partial<Shot>> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch("/api/shot", {
        method: "POST",
        headers: apiHeaders(),
        body: JSON.stringify({ url: s.url, device: s.device, options, login }),
      });
      if (res.ok) {
        // One JPEG, or (for pages taller than a JPEG can hold) several parts back to back
        const all = await res.blob();
        const sizes = (res.headers.get("x-part-sizes") || String(all.size)).split(",").map(Number);
        const heights = (res.headers.get("x-part-heights") || res.headers.get("x-height") || "0").split(",").map(Number);
        const partBlobs: Blob[] = [];
        for (let i = 0, at = 0; i < sizes.length; at += sizes[i], i++) partBlobs.push(all.slice(at, at + sizes[i], "image/jpeg"));
        const blob = partBlobs[0];
        const extraParts = partBlobs.slice(1).map((b, i) => ({ blob: b, src: URL.createObjectURL(b), height: heights[i + 1] || 0 }));
        return {
          status: "done", blob, src: URL.createObjectURL(blob),
          extraParts: extraParts.length ? extraParts : undefined,
          firstPartHeight: heights[0] || undefined,
          width: Number(res.headers.get("x-width")) || undefined,
          height: Number(res.headers.get("x-height")) || undefined,
          truncated: res.headers.get("x-truncated") === "1",
          httpStatus: Number(res.headers.get("x-status")) || undefined,
          broken: (() => {
            try { return JSON.parse(decodeURIComponent(res.headers.get("x-broken-images") || "%5B%5D")) as string[]; }
            catch { return []; }
          })(),
        };
      }
      const data = await res.json().catch(() => null);
      // Pass expired: get a new one and try again
      if (res.status === 403 && data?.code === "verify" && attempt === 0) {
        humanPass = ""; passExpires = 0;
        try { await ensureHuman(humanBox); continue; } catch (e) { return { status: "failed", error: (e as Error).message }; }
      }
      const message = data?.error
        || (res.status === 504 ? "The page took too long to load." : `Server error (${res.status}).`);
      // Retry once on server errors; a 4xx answer won't change on retry
      if (res.status < 500 || attempt === 1) return { status: "failed", error: message };
    } catch {
      if (attempt === 1) return { status: "failed", error: "Network error. Check your connection." };
    }
  }
  return { status: "failed", error: "Could not capture this page." };
}

/** One numbered row of the form: label on the left on wide screens, controls on the right. */
function Step({ n, title, hint, children }: { n: number; title: string; hint: string; children: ReactNode }) {
  return (
    <div className="grid gap-4 border-b border-line px-5 py-6 sm:px-7 lg:grid-cols-[14rem_1fr] lg:gap-8">
      <div className="flex gap-3">
        <span className="grid size-7 shrink-0 place-items-center rounded-full border-2 border-ink text-[0.85rem] font-extrabold tabular-nums">{n}</span>
        <div>
          <h2 className="text-[1.05rem] font-bold leading-7">{title}</h2>
          <p className="mt-0.5 text-[0.88rem] leading-snug text-muted">{hint}</p>
        </div>
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function Glyph({ width, height, mobile, dashed }: { width: number; height: number; mobile?: boolean; dashed?: boolean }) {
  const k = 0.058;
  return (
    <span
      className={`block border-2 transition-colors ${mobile ? "rounded-md" : "rounded"} ${dashed ? "border-dashed" : ""} border-muted bg-sunken group-has-[:checked]:border-ink group-has-[:checked]:bg-surface`}
      style={{ width: Math.round(width * k), height: Math.round(height * k) }}
    />
  );
}

export default function ScreenshotApp() {
  const [urlsText, setUrlsText] = useState("");
  const [mode, setMode] = useState<Mode>("urls");
  const [devices, setDevices] = useState<string[]>(DEFAULT_DEVICES);
  const [customOn, setCustomOn] = useState(false);
  // Kept as text so the field can be cleared and retyped; checked when starting
  const [customWidth, setCustomWidth] = useState("1366");
  const [options, setOptions] = useState<CaptureOptions>(DEFAULT_OPTIONS);
  const [error, setError] = useState("");
  const [run, setRun] = useState<Run | null>(null);
  const humanRef = useRef<HTMLDivElement>(null);
  // Staging login. The password lives only in this tab's memory: never saved, never stored on the server
  const [loginOn, setLoginOn] = useState(false);
  const [loginUser, setLoginUser] = useState("");
  const [loginPass, setLoginPass] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const stopRef = useRef(false);
  const runRef = useRef<Run | null>(null);
  runRef.current = run;
  const runOpts = useRef<CaptureOptions>(DEFAULT_OPTIONS);
  const resultsRef = useRef<HTMLDivElement>(null);
  const loaded = useRef(false);

  // Remember the last choices in this browser
  useEffect(() => {
    try {
      const p = JSON.parse(localStorage.getItem("pf-prefs") || "{}");
      if (p.urlsText) setUrlsText(p.urlsText);
      if (p.mode) setMode(p.mode === "wordpress" ? "key" : p.mode);
      if (Array.isArray(p.devices)) setDevices(p.devices.filter((d: string) => getDevice(d)));
      if (typeof p.customOn === "boolean") setCustomOn(p.customOn);
      if (p.customWidth) setCustomWidth(String(p.customWidth));
      if (p.options) setOptions({ ...DEFAULT_OPTIONS, ...p.options });
      if (typeof p.loginOn === "boolean") setLoginOn(p.loginOn);
      if (p.loginUser) setLoginUser(p.loginUser);
    } catch {}
    loaded.current = true;
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    try { localStorage.setItem("pf-prefs", JSON.stringify({ urlsText: urlsText.replace(/\/\/[^/\s@]+:[^/\s]*@/g, "//"), mode, devices, customOn, customWidth, options, loginOn, loginUser })); } catch {}
  }, [urlsText, mode, devices, customOn, customWidth, options, loginOn, loginUser]);

  const running = run?.phase === "discovering" || run?.phase === "capturing";
  useEffect(() => {
    if (!running) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [running]);

  // The same page (or, in WordPress mode, the same site) written several ways counts once
  // A site can also carry its own login inside the address: https://user:pass@staging.site.com
  // It's taken out of the address here, so it never shows in results, file names or the report.
  const { urls, inlineLogins } = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    const logins = new Map<string, Login>();
    for (let u of urlsText.split(/[\s,]+/).map(normalizeUrl)) {
      if (!u) continue;
      const parsed = new URL(u);
      if (parsed.username || parsed.password) {
        logins.set(hostOf(u), { username: decodeURIComponent(parsed.username), password: decodeURIComponent(parsed.password) });
        parsed.username = ""; parsed.password = "";
        u = parsed.toString();
      }
      const key = mode !== "urls" ? hostOf(u) : pageKey(u);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(mode !== "urls" ? new URL(u).origin + "/" : u);
    }
    return { urls: out, inlineLogins: logins };
  }, [urlsText, mode]);

  // Which login a URL gets. The server still only uses it if that site asks for a password.
  // Read at request time, so fixing a wrong password and pressing Retry uses the new one.
  const loginForRef = useRef<(url: string) => Login | null>(() => null);
  loginForRef.current = (url: string) =>
    inlineLogins.get(hostOf(url)) ?? (loginOn && (loginUser || loginPass) ? { username: loginUser, password: loginPass } : null);
  const customValid = /^\d{3,4}$/.test(customWidth) && !!getDevice(`custom:${customWidth}`);
  const chosen = useMemo(() => {
    const list = DEVICES.map((d) => d.id).filter((id) => devices.includes(id));
    if (customOn && customValid) list.push(`custom:${customWidth}`);
    return list;
  }, [devices, customOn, customWidth, customValid]);
  // Sitemap mode: as many pages per site as the per-run limit allows
  const sitemapLimit = Math.min(MAX_SITEMAP_PAGES, Math.floor(MAX_SHOTS / Math.max(1, urls.length * chosen.length)));
  const estimate = urls.length * chosen.length * (mode === "urls" ? 1 : mode === "key" ? KEY_PAGE_COUNT : sitemapLimit);

  const setOpt = <K extends keyof CaptureOptions>(key: K, value: CaptureOptions[K]) =>
    setOptions((o) => ({ ...o, [key]: value }));
  const toggleDevice = (id: string) =>
    setDevices((list) => (list.includes(id) ? list.filter((d) => d !== id) : [...list, id]));

  const patchShot = (id: string, patch: Partial<Shot>) =>
    setRun((r) => r && { ...r, shots: r.shots.map((s) => (s.id === id ? { ...s, ...patch } : s)) });

  async function start() {
    setError("");
    if (!urlsText.trim()) return setError("Add at least one website address.");
    if (!urls.length) return setError("That doesn't look like a website address. Use a domain like example.com or a full https:// link.");
    if (urls.length > MAX_SITES) return setError(`Add up to ${MAX_SITES} websites at a time.`);
    if (customOn && !customValid) return setError("Custom width must be a number from 320 to 3840.");
    if (!chosen.length) return setError("Pick at least one device.");
    if (mode === "sitemap" && sitemapLimit < 1) return setError(`Too many websites and devices for one run. Pick fewer (the limit is ${MAX_SHOTS} screenshots).`);
    if (mode !== "sitemap" && estimate > MAX_SHOTS) return setError(`That could be up to ${estimate} screenshots. The limit is ${MAX_SHOTS} per run, so pick fewer websites or devices.`);
    if (loginOn && !loginUser && !loginPass) return setError("Enter the site's username and password, or turn off \"Password-protected site\".");

    try { await ensureHuman(humanRef.current); }
    catch (e) { return setError((e as Error).message); }

    run?.shots.forEach((s) => { if (s.src) URL.revokeObjectURL(s.src); s.extraParts?.forEach((p) => URL.revokeObjectURL(p.src)); });
    stopRef.current = false;
    const opts = { ...options };
    runOpts.current = opts;
    const startedAt = Date.now();
    const notes: Record<string, string> = {};
    setRun({ startedAt, mode, devices: chosen, phase: mode !== "urls" ? "discovering" : "capturing", shots: [], notes });
    setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);

    // 1) Work out which pages to capture
    const shots: Shot[] = [];
    const addPage = (site: string, label: string, ord: number, url: string | null, note?: string) => {
      for (const device of chosen) {
        shots.push({
          id: uid(), site, label, ord, url: url ?? "", device,
          // A page the site doesn't have isn't a failed screenshot
          status: note ? "failed" : url ? "queued" : "missing",
          error: url ? undefined : note ?? "Not on this site",
        });
      }
    };

    if (mode !== "urls") {
      type Found = { site: string; kind: string; total?: number; hasSitemap?: boolean; pages: { label: string; ord: number; url: string | null }[] };
      const found = await mapLimit(urls, 3, async (u) => {
        try {
          const ask = () => fetch("/api/discover", {
            method: "POST", headers: apiHeaders(),
            body: JSON.stringify({ url: u, login: loginForRef.current(u), mode: mode === "sitemap" ? "sitemap" : "key", limit: sitemapLimit }),
          });
          let res = await ask();
          if (res.status === 403) { humanPass = ""; passExpires = 0; await ensureHuman(humanBox); res = await ask(); }
          const data = await res.json();
          if (!res.ok) throw new Error(data?.error || "Could not read this site.");
          return data as Found;
        } catch (e) {
          // Keep the home address so the failed tile can be retried (e.g. after entering a login)
          return { site: hostOf(u), pages: [{ label: "home", ord: 0, url: u }], error: (e as Error).message };
        }
      });
      for (const f of found) {
        const err = "error" in f ? (f.error as string) : undefined;
        if (!err && "kind" in f && f.kind === "sitemap") {
          const n = f.pages.length;
          if (!f.hasSitemap) notes[f.site] = "No sitemap was found on this site, so only the home page was captured. Try \"Key pages\" instead.";
          else if ((f.total ?? n) > n) notes[f.site] = `Found ${f.total} pages in the sitemap. Capturing the first ${n} (main pages first). Pick fewer devices or websites to capture more.`;
          else notes[f.site] = `Found ${n} page${n === 1 ? "" : "s"} in the sitemap.`;
        }
        for (const p of f.pages) addPage(f.site, p.label, p.ord, p.url, err);
      }
    } else {
      const counters = new Map<string, number>();
      const seen = new Map<string, number>();
      for (const u of urls) {
        const site = hostOf(u);
        const ord = counters.get(site) ?? 0;
        counters.set(site, ord + 1);
        let label = slugFromUrl(u);
        const n = (seen.get(site + label) ?? 0) + 1;
        seen.set(site + label, n);
        if (n > 1) label += `-${n}`;
        addPage(site, label, ord, u);
      }
    }
    setRun((r) => r && { ...r, phase: "capturing", shots: [...shots], notes: { ...notes } });

    // 2) Capture: each screenshot is its own short request to the server
    const queue = shots.filter((s) => s.status === "queued");
    let i = 0;
    await Promise.all(Array.from({ length: PARALLEL }, async () => {
      while (i < queue.length && !stopRef.current) {
        const s = queue[i++];
        patchShot(s.id, { status: "running" });
        patchShot(s.id, await requestShot(s, opts, loginForRef.current(s.url)));
      }
    }));

    if (stopRef.current) {
      setRun((r) => r && {
        ...r, phase: "stopped",
        shots: r.shots.map((s) => (s.status === "queued" ? { ...s, status: "failed", error: "Stopped before capture." } : s)),
      });
    } else {
      setRun((r) => r && { ...r, phase: "done" });
    }
  }

  /**
   * Retakes only the given screenshots, with the same options as the run.
   * A screenshot that was already fine keeps its old image if the retake fails.
   */
  async function retry(ids: string[]) {
    const current = runRef.current;
    if (!current || retrying) return;
    const targets = current.shots.filter((s) => ids.includes(s.id) && s.url && s.status !== "running" && s.status !== "missing");
    if (!targets.length) return;
    setRetrying(true);
    stopRef.current = false;
    setRun((r) => r && { ...r, phase: "capturing" });
    let i = 0;
    await Promise.all(Array.from({ length: PARALLEL }, async () => {
      while (i < targets.length && !stopRef.current) {
        const prior = targets[i++];
        patchShot(prior.id, { status: "running", retakeError: undefined });
        const result = await requestShot(prior, runOpts.current, loginForRef.current(prior.url));
        if (result.status === "failed" && prior.status === "done") {
          patchShot(prior.id, { ...prior, retakeError: result.error });
        } else {
          if (prior.src) URL.revokeObjectURL(prior.src);
          prior.extraParts?.forEach((p) => URL.revokeObjectURL(p.src));
          patchShot(prior.id, { ...result, error: result.error, retakeError: undefined });
        }
      }
    }));
    setRun((r) => r && { ...r, phase: stopRef.current ? "stopped" : "done" });
    setRetrying(false);
  }

  return (
    <div>
        <form
          className="overflow-hidden rounded-[14px] border border-line bg-surface shadow-[0_1px_0_var(--line),0_18px_40px_-24px_rgba(18,27,46,.35)]"
          onSubmit={(e) => { e.preventDefault(); if (!running) start(); }}
          noValidate
        >
          <Step n={1} title="Websites" hint="One per line. A domain like example.com, or the full address of a page.">
            <textarea
              value={urlsText}
              onChange={(e) => setUrlsText(e.target.value)}
              rows={4}
              spellCheck={false}
              placeholder={"example.com\nexample.com/pricing"}
              aria-label="Website addresses, one per line"
              className="pf-field block resize-y px-3.5 py-3 font-mono text-[0.92rem] leading-relaxed"
            />
          </Step>

          <Step n={2} title="What to capture" hint="Just the pages you typed, the main pages of each site, or everything in its sitemap.">
            <fieldset>
              <legend className="sr-only">What to capture</legend>
              <div className="grid gap-3 sm:grid-cols-3">
                {([
                  ["urls", "Exact pages", "Only the addresses you listed."],
                  ["key", "Key pages", "Home, about, services, pricing, contact, blog, a post, privacy and terms. WordPress also gets category and author pages."],
                  ["sitemap", "All pages", `Every page in the site's sitemap, up to ${MAX_SITEMAP_PAGES} per site.`],
                ] as const).map(([value, title, text]) => (
                  <label key={value} className="pf-crop cursor-pointer">
                    <input type="radio" name="mode" value={value} checked={mode === value}
                      onChange={() => setMode(value)} className="sr-only" />
                    <span className="pf-choice px-4 py-3.5">
                      <b className="block font-bold">{title}</b>
                      <small className="mt-0.5 block text-[0.85rem] leading-snug text-muted">{text}</small>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="mt-4">
              <label className="inline-flex cursor-pointer items-start gap-2.5">
                <input type="checkbox" checked={loginOn} onChange={(e) => setLoginOn(e.target.checked)} className="mt-1 size-4 accent-accent" />
                <span>
                  <b className="font-semibold">Password-protected site</b>
                  <small className="ml-2 text-[0.85rem] text-muted">For staging sites that show a login box before they open.</small>
                </span>
              </label>
              {loginOn && (
                <div className="mt-3 grid gap-3 rounded-[10px] bg-sunken p-4 sm:grid-cols-2">
                  <label className="grid gap-1 text-[0.9rem] font-semibold">Username
                    <input value={loginUser} onChange={(e) => setLoginUser(e.target.value)} autoComplete="off" spellCheck={false}
                      className="pf-field px-3 py-2 font-normal" />
                  </label>
                  <label className="grid gap-1 text-[0.9rem] font-semibold">Password
                    <span className="flex gap-2">
                      <input type={showPass ? "text" : "password"} value={loginPass} onChange={(e) => setLoginPass(e.target.value)} autoComplete="off"
                        className="pf-field min-w-0 flex-1 px-3 py-2 font-normal" />
                      <button type="button" onClick={() => setShowPass((v) => !v)}
                        className="rounded-lg border border-line bg-surface px-3 text-sm font-semibold text-muted hover:text-ink">{showPass ? "Hide" : "Show"}</button>
                    </span>
                  </label>
                  <p className="text-[0.85rem] text-muted sm:col-span-2">
                    Only sent to sites that ask for a password, never to other sites in the list. Not saved anywhere.
                    Different logins per site? Write them in the address: <code className="font-mono">https://user:pass@staging.site.com</code>
                  </p>
                </div>
              )}
            </div>
          </Step>

          <Step n={3} title="Devices" hint="Pick as many as you like. Each one is a real screen size.">
            <fieldset>
              <legend className="sr-only">Devices</legend>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {DEVICES.map((d) => (
                  <label key={d.id} title={`${d.width} × ${d.height}`} className="pf-crop group cursor-pointer">
                    <input type="checkbox" className="sr-only" checked={devices.includes(d.id)} onChange={() => toggleDevice(d.id)} />
                    <span className="pf-choice grid content-end justify-items-center gap-0.5 px-2 pb-3 pt-4 text-center">
                      <span className="mb-2 flex h-[80px] items-end"><Glyph width={d.width} height={d.height} mobile={d.mobile} /></span>
                      <span className="text-[0.9rem] font-bold">{d.name}</span>
                      <span className="text-[0.8rem] tabular-nums text-muted">{d.width} × {d.height}</span>
                    </span>
                  </label>
                ))}
                <label className="pf-crop group cursor-pointer">
                  <input type="checkbox" className="sr-only" checked={customOn} onChange={(e) => setCustomOn(e.target.checked)} />
                  <span className="pf-choice grid content-end justify-items-center gap-0.5 px-2 pb-3 pt-4 text-center">
                    <span className="mb-2 flex h-[80px] items-end"><Glyph width={1366} height={900} dashed /></span>
                    <span className="text-[0.9rem] font-bold">Custom width</span>
                    <span className="flex items-center gap-1 text-[0.8rem] text-muted">
                      <input type="text" inputMode="numeric" value={customWidth} aria-label="Custom width in pixels"
                        aria-invalid={customOn && !customValid}
                        onChange={(e) => { setCustomWidth(e.target.value.replace(/\D/g, "").slice(0, 4)); setCustomOn(true); }}
                        className={`w-16 rounded border bg-surface px-1 py-0.5 text-center text-ink ${customOn && !customValid ? "border-bad" : "border-line"}`} /> px
                    </span>
                  </span>
                </label>
              </div>
            </fieldset>

            <details className="group/opts mt-5">
              <summary className="inline-flex cursor-pointer list-none items-center gap-2 font-semibold marker:hidden [&::-webkit-details-marker]:hidden">
                <svg viewBox="0 0 10 10" className="size-2.5 transition-transform group-open/opts:rotate-90" aria-hidden="true"><path d="M3 1l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
                More options
              </summary>
              <div className="mt-4 grid gap-x-6 gap-y-3 rounded-[10px] bg-sunken p-4 sm:grid-cols-2">
                {([
                  ["fullPage", "Capture the whole page, top to bottom (turn off for a quick first-screen check)"],
                  ["noCache", "Skip all caches (get the live, fresh version)"],
                  ["blockAds", "Block ads and trackers"],
                  ["hideCookies", "Hide cookie banners and popups"],
                  ["dark", "Dark mode, on sites that support it"],
                  ["retina", "Retina sharpness (2×, larger files)"],
                ] as const).map(([key, text]) => (
                  <label key={key} className="flex cursor-pointer items-start gap-2.5 text-[0.93rem]">
                    <input type="checkbox" checked={options[key]} onChange={(e) => setOpt(key, e.target.checked)}
                      className="mt-1 size-4 accent-accent" />
                    <span>{text}</span>
                  </label>
                ))}
                <label className="grid gap-1 text-[0.9rem] font-semibold">Image quality
                  <select value={options.quality} onChange={(e) => setOpt("quality", Number(e.target.value))}
                    className="pf-field px-3 py-2 font-normal">
                    <option value={90}>High (bigger files)</option>
                    <option value={80}>Balanced</option>
                    <option value={65}>Small files</option>
                  </select>
                </label>
                <label className="grid gap-1 text-[0.9rem] font-semibold">Extra wait before capture (seconds)
                  <input type="number" min={0} max={8} step={0.5} value={options.delay / 1000}
                    onChange={(e) => setOpt("delay", Math.min(8000, Math.max(0, Math.round((Number(e.target.value) || 0) * 1000))))}
                    className="pf-field px-3 py-2 font-normal" />
                </label>
                <label className="grid gap-1 text-[0.9rem] font-semibold sm:col-span-2">Hide these elements
                  <span className="text-[0.85rem] font-normal text-muted">CSS selectors, one per line. Useful for chat widgets or sticky bars.</span>
                  <textarea value={options.hideSelectors} onChange={(e) => setOpt("hideSelectors", e.target.value)}
                    rows={2} spellCheck={false} placeholder=".chat-widget"
                    className="pf-field px-3 py-2 font-mono text-sm font-normal" />
                </label>
              </div>
            </details>
          </Step>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-line bg-sunken px-5 py-4 sm:px-7">
            <button type="submit" disabled={running || retrying} className="pf-btn px-7 py-3.5 text-[1.02rem]">
              {running ? "Capturing…" : "Take screenshots"}
            </button>
            {estimate > 0 ? (
              <span className={`text-[0.95rem] ${mode !== "sitemap" && estimate > MAX_SHOTS ? "font-semibold text-bad" : "text-muted"}`}>
                {mode === "urls" ? "" : "Up to "}<b className="font-bold text-ink tabular-nums">{estimate}</b> screenshot{estimate === 1 ? "" : "s"}
                {mode !== "sitemap" && estimate > MAX_SHOTS ? `, the limit is ${MAX_SHOTS}` : ""}
              </span>
            ) : (
              <span className="text-[0.95rem] text-muted">Add a website to start.</span>
            )}
          </div>
          {/* Cloudflare's human check appears here only if it needs a click */}
          <div ref={(el) => { humanRef.current = el; humanBox = el; }} className="px-5 pb-4 empty:hidden sm:px-7" />
          {error && <p role="alert" className="mx-5 mb-5 rounded-lg bg-bad-soft px-3.5 py-2.5 text-[0.93rem] text-bad sm:mx-7">{error}</p>}
        </form>

        <div ref={resultsRef} className="scroll-mt-20">
          {run && <Results key={run.startedAt} run={run} onStop={() => { stopRef.current = true; }} onRetry={retry} />}
        </div>
    </div>
  );
}
