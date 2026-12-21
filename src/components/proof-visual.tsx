import type { CSSProperties } from "react";

/**
 * Hero illustration: what a visitor sees on one screen (desktop and phone) next to the
 * whole page as PageFrame captures it, measured with a pixel ruler. The capture line runs
 * down the full page once when the page opens (skipped with reduced motion).
 * Pure SVG, no images: it costs nothing to load.
 */
export function ProofVisual({ className = "" }: { className?: string }) {
  const S = { x: 432, y: 10, w: 64, h: 380 }; // the full-page strip
  const ticks = Array.from({ length: 21 }, (_, i) => i);
  const labels: [number, string][] = [[0, "0"], [5, "3,000"], [10, "6,000"], [15, "9,000"]];
  const scan = { "--pf-scan-h": `${S.h}px` } as CSSProperties;

  return (
    <svg viewBox="0 0 580 400" role="img" aria-label="A desktop and phone screen next to the full-length page, measured at 11,489 pixels tall"
      className={className}>
      {/* links: this screen is this slice of the page */}
      <g stroke="var(--muted)" strokeWidth="1" strokeDasharray="3 4" opacity=".55">
        <path d={`M362 44 L${S.x - 4} ${S.y}`} />
        <path d={`M362 270 L${S.x - 4} ${S.y + 30}`} />
      </g>

      {/* desktop screen */}
      <g>
        <rect x="1" y="44" width="360" height="226" rx="9" fill="var(--surface)" stroke="var(--line)" strokeWidth="1.5" />
        <path d="M1 70 H361" stroke="var(--line)" strokeWidth="1.5" />
        <rect x="14" y="52" width="150" height="11" rx="5.5" fill="var(--sunken)" stroke="var(--line)" />
        <text x="24" y="60.5" fontSize="7.5" fill="var(--muted)">yoursite.com</text>
        <rect x="20" y="84" width="34" height="7" rx="2" fill="var(--ink)" />
        <rect x="236" y="85" width="22" height="5" rx="2" fill="var(--line)" />
        <rect x="266" y="85" width="22" height="5" rx="2" fill="var(--line)" />
        <rect x="296" y="85" width="22" height="5" rx="2" fill="var(--line)" />
        <rect x="326" y="83" width="18" height="9" rx="3" fill="var(--ink)" />
        <rect x="20" y="112" width="150" height="11" rx="2" fill="var(--ink)" />
        <rect x="20" y="128" width="112" height="11" rx="2" fill="var(--ink)" />
        <rect x="20" y="148" width="140" height="5" rx="2" fill="var(--line)" />
        <rect x="20" y="158" width="122" height="5" rx="2" fill="var(--line)" />
        <rect x="20" y="172" width="52" height="15" rx="4" fill="var(--ink)" />
        <rect x="196" y="106" width="148" height="84" rx="5" fill="var(--sunken)" stroke="var(--line)" />
        <path d="M206 180 l34 -38 l22 24 l14 -14 l58 28 z" fill="var(--line)" />
        <circle cx="318" cy="126" r="8" fill="var(--line)" />
        <rect x="20" y="206" width="100" height="50" rx="5" fill="var(--sunken)" stroke="var(--line)" />
        <rect x="132" y="206" width="100" height="50" rx="5" fill="var(--sunken)" stroke="var(--line)" />
        <rect x="244" y="206" width="100" height="50" rx="5" fill="var(--sunken)" stroke="var(--line)" />
      </g>

      {/* phone screen */}
      <g>
        <rect x="270" y="150" width="114" height="232" rx="17" fill="var(--surface)" stroke="var(--ink)" strokeWidth="2" />
        <rect x="309" y="157" width="36" height="7" rx="3.5" fill="var(--ink)" />
        <rect x="282" y="176" width="26" height="6" rx="2" fill="var(--ink)" />
        <path d="M360 176 h12 M360 179.5 h12 M360 183 h12" stroke="var(--ink)" strokeWidth="1.5" />
        <rect x="282" y="196" width="88" height="9" rx="2" fill="var(--ink)" />
        <rect x="282" y="209" width="66" height="9" rx="2" fill="var(--ink)" />
        <rect x="282" y="226" width="84" height="4" rx="2" fill="var(--line)" />
        <rect x="282" y="234" width="72" height="4" rx="2" fill="var(--line)" />
        <rect x="282" y="246" width="44" height="13" rx="4" fill="var(--ink)" />
        <rect x="282" y="270" width="90" height="64" rx="5" fill="var(--sunken)" stroke="var(--line)" />
        <path d="M288 328 l24 -28 l16 18 l10 -10 l30 20 z" fill="var(--line)" />
        <rect x="282" y="344" width="90" height="26" rx="5" fill="var(--sunken)" stroke="var(--line)" />
      </g>

      {/* the whole page */}
      <g>
        <rect x={S.x} y={S.y} width={S.w} height={S.h} rx="3" fill="var(--surface)" stroke="var(--line)" strokeWidth="1.5" />
        <rect x={S.x + 6} y={S.y + 6} width="14" height="3" rx="1" fill="var(--ink)" />
        <rect x={S.x + 6} y={S.y + 14} width="34" height="4" rx="1" fill="var(--ink)" />
        <rect x={S.x + 6} y={S.y + 20} width="26" height="4" rx="1" fill="var(--ink)" />
        <rect x={S.x + 6} y={S.y + 36} width={S.w - 12} height="34" rx="2" fill="var(--sunken)" stroke="var(--line)" strokeWidth=".75" />
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={S.x + 6 + (i % 2) * 27} y={S.y + 78 + Math.floor(i / 2) * 27} width="25" height="23" rx="2" fill="var(--sunken)" stroke="var(--line)" strokeWidth=".75" />
        ))}
        {Array.from({ length: 9 }, (_, i) => (
          <rect key={i} x={S.x + 6} y={S.y + 142 + i * 7} width={i % 3 === 2 ? 34 : 52} height="3" rx="1" fill="var(--line)" />
        ))}
        <rect x={S.x + 6} y={S.y + 212} width={S.w - 12} height="44" rx="2" fill="var(--sunken)" stroke="var(--line)" strokeWidth=".75" />
        {[0, 1, 2].map((i) => (
          <rect key={i} x={S.x + 6} y={S.y + 264 + i * 22} width={S.w - 12} height="18" rx="2" fill="var(--sunken)" stroke="var(--line)" strokeWidth=".75" />
        ))}
        <rect x={S.x} y={S.y + S.h - 34} width={S.w} height="34" rx="3" fill="var(--ink)" />
        <rect x={S.x + 6} y={S.y + S.h - 25} width="20" height="3" rx="1" fill="var(--canvas)" opacity=".7" />
        <rect x={S.x + 6} y={S.y + S.h - 18} width="30" height="2" rx="1" fill="var(--canvas)" opacity=".4" />

        {/* first screen bracket */}
        <rect x={S.x - 3} y={S.y - 1} width={S.w + 6} height="32" fill="none" stroke="var(--muted)" strokeWidth="1" strokeDasharray="2 2" />

        {/* capture sweep */}
        <rect className="pf-scan-fill" x={S.x} y={S.y} width={S.w} height={S.h} fill="var(--accent)" opacity=".08" />
        <g className="pf-scan-line" style={scan}>
          <rect x={S.x - 8} y={S.y - 1} width={S.w + 16} height="2" fill="var(--accent)" />
        </g>

        {/* crop marks */}
        <g fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="square">
          <path d={`M${S.x - 10} ${S.y + 4} V${S.y - 6} H${S.x}`} />
          <path d={`M${S.x + S.w} ${S.y - 6} H${S.x + S.w + 10} V${S.y + 4}`} />
          <path d={`M${S.x - 10} ${S.y + S.h - 4} V${S.y + S.h + 6} H${S.x}`} />
          <path d={`M${S.x + S.w} ${S.y + S.h + 6} H${S.x + S.w + 10} V${S.y + S.h - 4}`} />
        </g>
      </g>

      {/* ruler */}
      <g stroke="var(--muted)" strokeWidth="1">
        <path d={`M${S.x + S.w + 22} ${S.y} V${S.y + S.h}`} />
        {ticks.map((i) => (
          <path key={i} d={`M${S.x + S.w + 22} ${S.y + (S.h / 20) * i} h${i % 5 === 0 ? 8 : 4}`} />
        ))}
      </g>
      <g fontSize="9.5" fill="var(--muted)" style={{ fontVariantNumeric: "tabular-nums" }}>
        {labels.map(([i, t]) => (
          <text key={t} x={S.x + S.w + 34} y={S.y + (S.h / 20) * i + 3.5}>{t}</text>
        ))}
        <text x={S.x + S.w + 34} y={S.y + S.h + 3.5} fill="var(--ink)" fontWeight="700">11,489 px</text>
      </g>
    </svg>
  );
}
