"use client";

import { useEffect, useRef, useState } from "react";
import { chip, ChipKey, chips, Mark } from "@/components/openweights/chips";
import {
  guardThresholdGb,
  lengthCuts,
  rerunsCaps,
  rerunsControls,
  rerunsCuts,
  rerunsKills,
  rerunsLengths,
  rerunsOrder,
  rerunsPhones,
  type RerunsPhoneId,
} from "@/lib/openweights-reruns";

// The reruns study's charts, in three groups that each sit under their own heading on the page: the 2.6B's
// grades under two reply caps with how its long replies were cut and their lengths; the same-file controls;
// and Qwen3 32k against the memory guards' 6 GB threshold. Each phone keeps its colour and marker shape from
// chips.tsx. Every mark can be hovered, tapped or focused for its numbers; the tables below the charts have
// them all.
//
// Each chart is drawn twice: the wide drawing from sm up, and below sm a 320-unit-wide drawing laid out for a
// phone (panels stacked, labels above the bars), so nothing pans and no text renders under 10 px at 390 px.

const INK = "var(--color-ink)";
const SOFT = "var(--color-ink-soft)";
const RULE = "var(--color-rule)";
// The charts sit on the bench tint, so marker outlines and labels on dark bars are drawn in it.
const PANEL = "var(--color-bench)";
const WARN = "#b4452b";
const OK = "#c9cfdd";

type Tip = { x: number; y: number; lines: string[] } | null;
type Show = (x: number, y: number, lines: string[]) => void;
type Chart = { show: Show; hide: () => void; narrow?: boolean };

const frac = (s: string) => {
  const m = /(\d+)\/(\d+)/.exec(s);
  return m ? [+m[1], +m[2]] : null;
};
const win = (s: string) => parseInt(s);
const phone = (id: string) => rerunsPhones.find((p) => p.id === id)!;
const rowsOf = <T extends { phone: RerunsPhoneId; window: string }>(arr: T[]) =>
  [...arr].sort((a, b) => rerunsOrder.indexOf(a.phone) - rerunsOrder.indexOf(b.phone) || win(a.window) - win(b.window));

// What makes a mark a point: focusable, named for screen readers, and wired to the readout by hover, touch
// and keyboard focus.
const point = (show: Show, hide: () => void, lines: string[]) => ({
  "data-pt": "",
  tabIndex: 0,
  role: "img",
  "aria-label": lines.join(". "),
  onPointerMove: (e: React.PointerEvent) => show(e.clientX, e.clientY, lines),
  onPointerDown: (e: React.PointerEvent) => show(e.clientX, e.clientY, lines),
  onPointerLeave: (e: React.PointerEvent) => {
    if (e.pointerType === "mouse") hide();
  },
  onFocus: (e: React.FocusEvent<SVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    show(r.left + r.width / 2, r.top, lines);
  },
  onBlur: hide,
});

// Font sizes: the wide drawings render at 1 to 1.2 times their units, the phone ones at about 1, so the
// phone sizes are the floor the 10 px rule needs.
const fs = (narrow: boolean | undefined, wide: number, phoneSize = 11) => (narrow ? Math.max(phoneSize, wide) : wide);

// ---------- caps: dumbbells ----------
function Caps({ show, hide, narrow }: Chart) {
  const rows = rowsOf(rerunsCaps);
  const sets = [
    ["gsm8k", "GSM8K"],
    ["ifeval", "IFEval"],
  ] as const;
  // Side by side on a wide screen; one above the other on a phone.
  const W = narrow ? 320 : 640;
  const M = narrow ? { l: 116, r: 14, t: 30, b: 26 } : { l: 130, r: 16, t: 34, b: 30 };
  const rowH = narrow ? 24 : (380 - 34 - 30) / rows.length;
  const plotH = rowH * rows.length;
  const gap = narrow ? 18 : 30;
  const cw = narrow ? W - M.l - M.r : (W - M.l - M.r - gap) / 2;
  const block = M.t + plotH + M.b;
  const H = narrow ? block * 2 + gap : block;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label="GSM8K and IFEval passed at a 640 and a 2048 token cap, per phone and window" className="mx-auto w-full max-w-3xl">
      {sets.map(([k, label], i) => {
        const l = narrow ? M.l : M.l + i * (cw + gap);
        const top = narrow ? i * (block + gap) : 0;
        const x = (v: number) => l + (v / 30) * cw;
        return (
          <g key={k}>
            <text x={l} y={top + M.t - 16} fontSize={12} fontWeight={600} fill={INK}>
              {label}, passed out of 30
            </text>
            {[0, 10, 20, 30].map((v) => (
              <g key={v}>
                <line x1={x(v)} x2={x(v)} y1={top + M.t - 6} y2={top + M.t + plotH} stroke={RULE} />
                <text x={x(v)} y={top + M.t + plotH + 14} textAnchor="middle" fontSize={fs(narrow, 10.5)} fill={SOFT} className="tabular-nums">
                  {v}
                </text>
              </g>
            ))}
            {rows.map((rw, j) => {
              const y = top + M.t + rowH * (j + 0.5);
              const p = phone(rw.phone);
              const c = chip(rw.phone)!;
              const a = frac(rw[`${k}_640`]);
              const b = frac(rw[`${k}_2048`]);
              if (!a || !b) return null;
              const ta = [`${p.name}, ${rw.window} window, ${label}`, `640-token cap: ${rw[`${k}_640`]} passed`];
              const tb = [`${p.name}, ${rw.window} window, ${label}`, `2048-token cap: ${rw[`${k}_2048`]} passed`];
              return (
                <g key={`${rw.phone}-${rw.window}`}>
                  {(narrow || i === 0) && (
                    <text x={l - 10} y={y + 4} textAnchor="end" fontSize={fs(narrow, 11.5)} fill={SOFT}>
                      {p.short} &middot; {rw.window}
                    </text>
                  )}
                  <line x1={x(a[0])} x2={x(b[0])} y1={y} y2={y} stroke={c.color} strokeWidth={2} opacity={0.55} />
                  <Mark
                    shape={c.shape}
                    x={x(a[0])}
                    y={y}
                    r={narrow ? 5 : 6}
                    fill="none"
                    stroke={c.color}
                    strokeWidth={2}
                    pointerEvents="all"
                    {...point(show, hide, ta)}
                  />
                  <Mark shape={c.shape} x={x(b[0])} y={y} r={narrow ? 4.5 : 5} fill={c.color} stroke={PANEL} strokeWidth={1.2} {...point(show, hide, tb)} />
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}

// ---------- cuts: stacked bars ----------
function Cuts({ show, hide, narrow }: Chart) {
  const W = narrow ? 320 : 640;
  const M = narrow ? { l: 116, r: 12, t: 30, b: 26 } : { l: 130, r: 16, t: 34, b: 30 };
  const rows = rowsOf(rerunsCuts);
  const rowH = narrow ? 26 : (380 - 34 - 30) / rows.length;
  const H = M.t + rowH * rows.length + M.b;
  const x = (v: number) => M.l + (v / 60) * (W - M.l - M.r);
  const parts = [
    ["finished", OK, "finished"],
    ["edge", WARN, "cut by the window: prompt plus reply reached the window's limit"],
    ["cap", SOFT, "cut by the 2048-token reply cap"],
  ] as const;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Finished, window-cut and cap-cut replies per phone and window" className="mx-auto w-full max-w-3xl">
      {(narrow ? [0, 30, 60] : [0, 15, 30, 45, 60]).map((v) => (
        <g key={v}>
          <line x1={x(v)} x2={x(v)} y1={M.t - 6} y2={H - M.b} stroke={RULE} />
          <text x={x(v)} y={H - M.b + 14} textAnchor="middle" fontSize={fs(narrow, 10.5)} fill={SOFT} className="tabular-nums">
            {v}
          </text>
        </g>
      ))}
      <text x={M.l} y={M.t - 16} fontSize={12} fontWeight={600} fill={INK}>
        Replies out of 60
      </text>
      {rows.map((rw, j) => {
        const y = M.t + rowH * j + 4;
        const h = rowH - 8;
        const p = phone(rw.phone);
        // Where each part of the stack starts: the replies before it.
        const starts = parts.map((_, i) => parts.slice(0, i).reduce((sum, [k]) => sum + rw[k], 0));
        return (
          <g key={`${rw.phone}-${rw.window}`}>
            <text x={M.l - 10} y={y + h / 2 + 4} textAnchor="end" fontSize={fs(narrow, 11.5)} fill={SOFT}>
              {p.short} &middot; {rw.window}
            </text>
            {parts.map(([k, col, what], i) => {
              const n = rw[k];
              if (!n) return null;
              const x0 = starts[i];
              return (
                <g key={k}>
                  <rect
                    x={x(x0)}
                    y={y}
                    width={x(x0 + n) - x(x0)}
                    height={h}
                    fill={col}
                    {...point(show, hide, [`${p.name}, ${rw.window} window`, `${n} of ${rw.n} replies ${what}`])}
                  />
                  {n >= 4 && (
                    <text
                      x={x(x0 + n / 2)}
                      y={y + h / 2 + 4}
                      textAnchor="middle"
                      fontSize={fs(narrow, 10.5)}
                      fill={k === "finished" ? INK : PANEL}
                      className="pointer-events-none tabular-nums"
                    >
                      {n}
                      {narrow || k === "finished" ? "" : k === "edge" ? " window" : " cap"}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}

// ---------- lengths: two histograms ----------
const BIN = 128;
const XMAX = 2304;
const windows = ["2k", "32k"] as const;
const panelTitle = (w: (typeof windows)[number]) =>
  w === "2k" ? `2k window: ${lengthCuts("2k")} of 60 cut by the window` : `32k window: ${lengthCuts("32k")} of 60 cut by the reply cap`;
// Both panels share one count scale: the tallest bin of either.
const YMAX = Math.max(
  ...windows.map((w) => {
    const b: Record<number, number> = {};
    rerunsLengths[w].forEach(([g, p]) => {
      const k = Math.min(XMAX / BIN - 1, Math.floor((g + p) / BIN));
      b[k] = (b[k] || 0) + 1;
    });
    return Math.max(...Object.values(b));
  }),
);

function Lengths({ show, hide, narrow }: Chart) {
  const W = narrow ? 320 : 640;
  const H = narrow ? 320 : 380;
  const M = narrow ? { l: 28, r: 10, t: 30, b: 44 } : { l: 44, r: 16, t: 30, b: 46 };
  const gap = 28;
  const ph = (H - M.t - M.b - gap) / 2;
  const x = (v: number) => M.l + (v / XMAX) * (W - M.l - M.r);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Histogram of prompt plus reply length at the 2k and 32k windows" className="mx-auto w-full max-w-3xl">
      {windows.map((w, i) => {
        const top = M.t + i * (ph + gap);
        // A reply is cut by the window at 2k when prompt plus reply reached it, and cut by the cap when the
        // reply alone reached 2048.
        const bins = new Array(XMAX / BIN).fill(0);
        const edge = new Array(XMAX / BIN).fill(0);
        rerunsLengths[w].forEach(([g, p]) => {
          const t = g + p;
          const b = Math.min(bins.length - 1, Math.floor(t / BIN));
          if (w === "2k" && t >= 2047) edge[b]++;
          else if (g >= 2047) edge[b]++;
          else bins[b]++;
        });
        const yy = (v: number) => top + ph - (v / YMAX) * ph;
        return (
          <g key={w}>
            <text x={M.l} y={top - 8} fontSize={12} fontWeight={600} fill={INK}>
              {panelTitle(w)}
            </text>
            {[0, YMAX].map((v) => (
              <g key={v}>
                <line x1={M.l} x2={W - M.r} y1={yy(v)} y2={yy(v)} stroke={RULE} />
                <text x={M.l - 6} y={yy(v) + 4} textAnchor="end" fontSize={fs(narrow, 10.5)} fill={SOFT} className="tabular-nums">
                  {v}
                </text>
              </g>
            ))}
            {bins.map((v, k) => {
              const x0 = x(k * BIN) + 1;
              const bw = x(BIN) - x(0) - 2;
              const lo = k * BIN;
              const hi = lo + BIN;
              const where = `${w} window, ${lo} to ${hi} tokens of prompt plus reply`;
              return (
                <g key={k}>
                  {v > 0 && <rect x={x0} y={yy(v)} width={bw} height={top + ph - yy(v)} fill={OK} {...point(show, hide, [where, `${v} replies finished`])} />}
                  {edge[k] > 0 && (
                    <rect
                      x={x0}
                      y={yy(v + edge[k])}
                      width={bw}
                      height={yy(v) - yy(v + edge[k])}
                      fill={w === "2k" ? WARN : SOFT}
                      {...point(show, hide, [where, `${edge[k]} replies ${w === "2k" ? "cut by the window" : "cut by the 2048 reply cap"}`])}
                    />
                  )}
                </g>
              );
            })}
            {/* The 2k window's limit, drawn where it applies. At 32k a capped reply is 2,047 tokens plus its
                prompt, so it lands just past 2,048 with no line to mark. */}
            {w === "2k" && <line x1={x(2048)} x2={x(2048)} y1={top - 2} y2={top + ph} stroke={SOFT} strokeDasharray="4 4" />}
            {i === 1 &&
              (narrow ? [0, 1024, 2048] : [0, 512, 1024, 1536, 2048]).map((v) => (
                <text key={v} x={x(v)} y={top + ph + 16} textAnchor="middle" fontSize={fs(narrow, 10.5)} fill={SOFT} className="tabular-nums">
                  {v}
                </text>
              ))}
          </g>
        );
      })}
      <text x={(M.l + W - M.r) / 2} y={H - 6} textAnchor="middle" fontSize={12} fill={SOFT}>
        Prompt plus reply, tokens
      </text>
    </svg>
  );
}

// ---------- controls ----------
function Controls({ show, hide, narrow }: Chart) {
  const W = narrow ? 320 : 640;
  const M = narrow ? { l: 110, r: 18, t: 30, b: 30 } : { l: 150, r: 16, t: 34, b: 34 };
  const rows = rerunsControls;
  const rowH = narrow ? 46 : (380 - 34 - 34) / rows.length;
  const H = M.t + rowH * rows.length + M.b;
  const x = (v: number) => M.l + v * (W - M.l - M.r);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Identical replies between two runs of the same file, five controls" className="mx-auto w-full max-w-3xl">
      {[0, 0.25, 0.5, 0.75, 1].map((v) => (
        <g key={v}>
          <line x1={x(v)} x2={x(v)} y1={M.t - 6} y2={H - M.b} stroke={RULE} />
          {(!narrow || v % 0.5 === 0) && (
            <text x={x(v)} y={H - M.b + 14} textAnchor="middle" fontSize={fs(narrow, 10.5)} fill={SOFT} className="tabular-nums">
              {Math.round(v * 100)}%
            </text>
          )}
        </g>
      ))}
      <text x={narrow ? 8 : M.l} y={M.t - 16} fontSize={12} fontWeight={600} fill={INK}>
        Replies identical between the two runs
      </text>
      {rows.map((rw, j) => {
        const y = M.t + rowH * (j + 0.5);
        const p = phone(rw.phone);
        const col = chip(rw.phone)!.color;
        const grades = `Grades: GSM8K ${rw.first.gsm8k} then ${rw.second.gsm8k}, IFEval ${rw.first.ifeval} then ${rw.second.ifeval}, BFCL ${rw.first.bfcl} then ${rw.second.bfcl}`;
        const head = `${rw.model} ${rw.window} on the ${p.name}`;
        return (
          <g key={`${rw.model}-${rw.window}-${rw.phone}`}>
            <text x={M.l - 10} y={y - 3} textAnchor="end" fontSize={fs(narrow, 11.5)} fill={SOFT}>
              {rw.model} {rw.window}
            </text>
            <text x={M.l - 10} y={y + 12} textAnchor="end" fontSize={fs(narrow, 10.5)} fill={SOFT}>
              {p.short}
            </text>
            <rect
              x={x(rw.calls / rw.nbfcl) - 4}
              y={y - 9}
              width={8}
              height={18}
              rx={1}
              fill={col}
              {...point(show, hide, [head, `Parsed tool calls identical: ${rw.calls} of ${rw.nbfcl} BFCL prompts`, grades])}
            />
            <Mark
              shape="circle"
              x={x(rw.content / rw.n)}
              y={y}
              r={6.5}
              fill="none"
              stroke={col}
              strokeWidth={2}
              pointerEvents="all"
              {...point(show, hide, [head, `Shown text identical: ${rw.content} of ${rw.n} prompts`, grades])}
            />
            <Mark
              shape="circle"
              x={x(rw.raw / rw.n)}
              y={y}
              r={5}
              fill={col}
              stroke={PANEL}
              strokeWidth={1.2}
              {...point(show, hide, [head, `Raw token stream identical: ${rw.raw} of ${rw.n} prompts`, grades])}
            />
          </g>
        );
      })}
    </svg>
  );
}

// ---------- memory: one row per phone ----------
// The bar is what the test process held right after the 32k export loaded (RSS, the runner's figure). The
// dot is the guard's own figure when it stopped the process (PSS, from its log), the measure its 6 GB
// threshold applies to, so the dot, not the bar, is read against the dashed line.
const GBMAX = 16;
const GRID = [0, 4, 8, 12, 16];
function Memory({ show, hide, narrow }: Chart) {
  const rows = [...rerunsKills].sort((a, b) => rerunsOrder.indexOf(a.phone) - rerunsOrder.indexOf(b.phone));
  const W = narrow ? 320 : 640;
  // Each row's words sit above its bar, so the names never squeeze the scale.
  const M = { l: 10, r: 18, t: 8, b: 34 };
  const rowH = 72;
  const H = M.t + rowH * rows.length + M.b;
  const x = (gb: number) => M.l + (gb / GBMAX) * (W - M.l - M.r);
  const plotBottom = H - M.b;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Qwen3 32k on four phones: memory held after load, the guard's figure at the kill, and the 6 GB threshold" className="mx-auto w-full max-w-3xl">
      {GRID.map((g) => (
        <text key={g} x={x(g)} y={plotBottom + 16} textAnchor={g === 0 ? "start" : "middle"} fontSize={fs(narrow, 11)} fill={SOFT} className="tabular-nums">
          {g} GB
        </text>
      ))}
      {rows.map((rw, i) => {
        const p = phone(rw.phone);
        const killed = rw.prompts < 90;
        const gb = rw.rss / 1000;
        const top = M.t + rowH * i;
        const y = top + 46;
        const guard = rw.guard === "Samsung Heimdall" ? "Heimdall" : rw.guard ? "MIUI" : null;
        const outcome = killed ? `${guard} stopped it after ${rw.prompts} prompts` : `No guard; finished all ${rw.prompts} prompts`;
        return (
          <g key={rw.phone}>
            <text x={M.l} y={top + 12} fontSize={fs(narrow, 11.5)} fill={INK}>
              {p.name}, {rw.ram} GB RAM
            </text>
            <text x={M.l} y={top + 26} fontSize={fs(narrow, 11)} fill={killed ? WARN : SOFT}>
              {outcome}
            </text>
            {/* Grid and threshold only around the bar, so they never cross the row's words. */}
            {GRID.map((g) => (
              <line key={g} x1={x(g)} x2={x(g)} y1={y - 13} y2={y + 13} stroke={RULE} />
            ))}
            <line x1={x(guardThresholdGb)} x2={x(guardThresholdGb)} y1={y - 14} y2={y + 14} stroke={WARN} strokeDasharray="4 3" strokeWidth={1.5} />
            <rect
              x={x(0)}
              y={y - 7}
              width={x(gb) - x(0)}
              height={14}
              fill={OK}
              {...point(show, hide, [
                `${p.name} (${rw.device}), ${rw.ram} GB RAM`,
                `Held right after load (RSS): ${gb.toFixed(1)} GB`,
                killed ? `Stopped by ${rw.guard} after ${rw.prompts} prompts` : `Finished all ${rw.prompts} prompts`,
              ])}
            />
            <text x={x(gb) + 5} y={y + 4} fontSize={fs(narrow, 11)} fill={INK} className="tabular-nums">
              {gb.toFixed(1)}
            </text>
            <line x1={x(rw.ram)} x2={x(rw.ram)} y1={y - 10} y2={y + 10} stroke={INK} strokeWidth={2} />
            {rw.usedGb !== null && (
              <g>
                <circle
                  cx={x(rw.usedGb)}
                  cy={y}
                  r={5.5}
                  fill={INK}
                  stroke={PANEL}
                  strokeWidth={1.5}
                  {...point(show, hide, [`${p.name}: ${rw.guard}'s own figure when it stopped the process`, `${rw.usedGb.toFixed(2)} GB against a ${guardThresholdGb} GB threshold`])}
                />
                <text x={x(rw.usedGb) + 9} y={y + 4} fontSize={fs(narrow, 11)} fill={INK} className="tabular-nums">
                  {rw.usedGb.toFixed(2)}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

// ---------- legends ----------
const Ring = () => (
  <svg aria-hidden width={15} height={15} viewBox="0 0 15 15">
    <circle cx={7.5} cy={7.5} r={5.5} fill="none" stroke={INK} strokeWidth={2} />
  </svg>
);
const Disc = () => (
  <svg aria-hidden width={11} height={11} viewBox="0 0 11 11">
    <circle cx={5.5} cy={5.5} r={4.5} fill={INK} />
  </svg>
);
const Swatch = ({ color, w = 14, h = 10, r = 2 }: { color: string; w?: number; h?: number; r?: number }) => (
  <svg aria-hidden width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
    <rect width={w} height={h} rx={r} fill={color} />
  </svg>
);
const Dash = ({ color = SOFT, vertical = false }: { color?: string; vertical?: boolean }) =>
  vertical ? (
    <svg aria-hidden width={4} height={16} viewBox="0 0 4 16">
      <line x1={2} x2={2} y1={0} y2={16} stroke={color} strokeWidth={2} strokeDasharray="4 3" />
    </svg>
  ) : (
    <svg aria-hidden width={18} height={4} viewBox="0 0 18 4">
      <line x1={0} x2={18} y1={2} y2={2} stroke={color} strokeWidth={2} strokeDasharray="4 3" />
    </svg>
  );
const K = ({ children }: { children: React.ReactNode }) => <span className="inline-flex items-center gap-2">{children}</span>;
const Legend = ({ children }: { children: React.ReactNode }) => <p className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-soft">{children}</p>;
const ChipKeys = () => (
  <>
    {chips.map((c) => (
      <ChipKey key={c.id} id={c.id} />
    ))}
  </>
);

// The wide drawing from sm up, scrolling only on a screen between a phone and the drawing's own width; the
// phone drawing below sm, which fits.
const Both = ({ label, wide, narrow }: { label: string; wide: React.ReactNode; narrow: React.ReactNode }) => (
  <>
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className="mt-4 hidden overflow-x-auto rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue sm:block"
    >
      <div className="min-w-[34rem]">{wide}</div>
    </div>
    <div className="mt-4 sm:hidden">{narrow}</div>
  </>
);

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <figure className="min-w-0 rounded-[1.5rem] bg-bench p-5 sm:p-6">
      <h4 className="display text-xl">{title}</h4>
      {children}
    </figure>
  );
}

const Caption = ({ children }: { children: React.ReactNode }) => <p className="mt-2 max-w-3xl text-sm leading-6 text-ink-soft">{children}</p>;

// One readout per group: a tap or click away from every mark, or Escape, closes it.
function Group({ Body }: { Body: (chart: Chart) => React.ReactNode }) {
  const [tip, setTip] = useState<Tip>(null);
  const box = useRef<HTMLDivElement>(null);
  const show: Show = (cx, cy, lines) => {
    const r = box.current!.getBoundingClientRect();
    setTip({ x: Math.max(130, Math.min(cx - r.left, r.width - 130)), y: cy - r.top, lines });
  };
  const hide = () => setTip(null);
  useEffect(() => {
    const away = (e: PointerEvent) => {
      if (!(e.target as Element | null)?.closest?.("[data-pt]")) setTip(null);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setTip(null);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, []);
  return (
    <div ref={box} className="relative">
      <div className="grid items-start gap-6">
        <Body show={show} hide={hide} />
      </div>
      {tip && (
        <div
          role="status"
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border border-rule bg-white px-3 py-2 text-xs leading-5 shadow-sm"
          style={{ left: tip.x, top: tip.y - 12 }}
        >
          {tip.lines.map((l, i) => (
            <span key={l} className={`block tabular-nums ${i === 0 ? "font-medium text-ink" : "text-ink-soft"}`}>
              {l}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

// Of the replies cut on the Dimensity, the only phone whose reports kept each reply's length, how many were IFEval.
const ifevalCut2k = lengthCuts("2k", "ifeval");
const ifevalCut32k = lengthCuts("32k", "ifeval");

function CapFiguresBody(chart: Chart) {
  return (
    <>
        <>
          <Panel title="Prompts passed at each cap">
            <Caption>
              Prompts passed out of 30, per phone and window: hollow at the original 640-token reply cap, solid at the 2048-token rerun. BFCL was not rerun: its calls rarely
              reached their own cap, so its original grades stand.
            </Caption>
            <Both label="Prompts passed at each cap" wide={<Caps {...chart} />} narrow={<Caps {...chart} narrow />} />
            <Legend>
              <ChipKeys />
              <K>
                <Ring />
                640 cap
              </K>
              <K>
                <Disc />
                2048 cap
              </K>
            </Legend>
          </Panel>
          <Panel title="Where the long replies were cut">
            <Caption>
              The 60 GSM8K and IFEval replies of each phone and window at the 2048 cap: finished, cut by the window (prompt plus reply filled it) or cut by the reply cap (the
              benchmark stopped waiting). Only the Dimensity&apos;s reports kept each reply&apos;s length, and there most of the cut replies were IFEval ones: {ifevalCut2k} of {lengthCuts("2k")} at 2k and{" "}
              {ifevalCut32k} of {lengthCuts("32k")} at 32k.
            </Caption>
            <Both label="Where the long replies were cut" wide={<Cuts {...chart} />} narrow={<Cuts {...chart} narrow />} />
            <Legend>
              <K>
                <Swatch color={OK} />
                Finished
              </K>
              <K>
                <Swatch color={WARN} />
                Cut by the window
              </K>
              <K>
                <Swatch color={SOFT} />
                Cut by the 2048 cap
              </K>
            </Legend>
          </Panel>
          <Panel title="Reply length at 2k and at 32k">
            <Caption>
              Dimensity 9500s, 2048 cap, 60 replies per window, both panels on one scale. Each bar counts replies by prompt plus reply length, in steps of 128 tokens. At 2k,{" "}
              {lengthCuts("2k")} replies stop at the window&apos;s limit of 2,047 tokens. At 32k, each of the {lengthCuts("32k")} replies the cap cut holds 2,047 reply tokens
              plus its prompt, so it sits just past 2,048.
            </Caption>
            <Both label="Reply length at 2k and at 32k" wide={<Lengths {...chart} />} narrow={<Lengths {...chart} narrow />} />
            <Legend>
              <K>
                <Swatch color={WARN} />
                Cut by the window
              </K>
              <K>
                <Swatch color={SOFT} />
                Cut by the 2048 cap
              </K>
              <K>
                <Dash />
                2,048 tokens, the 2k window&apos;s limit
              </K>
            </Legend>
          </Panel>
        </>
    </>
  );
}

export function RerunsCapFigures() {
  return <Group Body={CapFiguresBody} />;
}

function RepeatFigureBody(chart: Chart) {
  return (
    <>
        <Panel title="Replies identical between the two runs">
          <Caption>
            How many of the five controls&apos; replies came back exactly the same: the raw stream, every token generated, and the shown text, the reply as the engine
            returns it, without its tool-call markup or a closed thinking block (an open one stays), over 90 prompts; and the tool calls the app would run, over the 30 BFCL prompts. Hover or
            tap a mark for each run&apos;s grades.
          </Caption>
          <Both label="Replies identical between the two runs" wide={<Controls {...chart} />} narrow={<Controls {...chart} narrow />} />
          <Legend>
            <K>
              <Disc />
              Raw stream
            </K>
            <K>
              <Ring />
              Shown text
            </K>
            <K>
              <Swatch color={INK} w={8} h={14} r={1} />
              Tool calls
            </K>
          </Legend>
        </Panel>
    </>
  );
}

export function RerunsRepeatFigure() {
  return <Group Body={RepeatFigureBody} />;
}

const stopped = rerunsKills.filter((r) => r.prompts < 90);
const noUsage = stopped.filter((r) => r.usedGb === null).map((r) => r.device);

function MemoryFigureBody(chart: Chart) {
  return (
    <>
        <Panel title="Qwen3-1.7B at 32k against the 6 GB rule">
          <Caption>
            Each row is one phone running the 32k export. The bar is the memory the test process held right after the export loaded. The dot is the memory the guard measured
            when it stopped the process, from its log, read in the units where its threshold is {guardThresholdGb} GB: the figure that threshold applies to, so read the dot,
            not the bar, against the dashed line. The {noUsage.join(" and ")}&apos;s log is not in the results, so it has no dot.
          </Caption>
          <Both label="Qwen3-1.7B at 32k against the 6 GB rule" wide={<Memory {...chart} />} narrow={<Memory {...chart} narrow />} />
          <Legend>
            <K>
              <Swatch color={OK} />
              Held right after load
            </K>
            <K>
              <Disc />
              The guard&apos;s own figure when it stopped the process
            </K>
            <K>
              <Dash color={WARN} vertical />
              {guardThresholdGb} GB, the threshold both guards logged
            </K>
            <K>
              <Swatch color={INK} w={3} h={14} r={0} />
              The phone&apos;s RAM
            </K>
          </Legend>
        </Panel>
    </>
  );
}

export function RerunsMemoryFigure() {
  return <Group Body={MemoryFigureBody} />;
}
