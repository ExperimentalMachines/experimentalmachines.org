"use client";

import { useRef, useState } from "react";
import { ChipKey, Mark, chip, chips } from "@/components/openweights/chips";
import {
  parseIdentity,
  qwenKvKbPerToken,
  windowCells,
  windowConditions,
  windowControl,
  windowIdent,
  windowProbe,
  windowTurns,
  type WindowCell,
} from "@/lib/openweights-window";

// The window study's four charts, all following the condition picked above
// them: resident memory after load, the paired speed probe, grades by window
// and replies identical to the largest window. Each phone keeps its colour and
// marker shape (chips.tsx); hollow markers are a second run of the same file.
// Every chart is drawn twice: the wide drawing from sm up, and a 330-unit one
// on a phone, where the three small multiples stack instead of sitting side by
// side, so nothing has to be panned. Hover or focus a point for its numbers;
// "Every number" below the charts has them all.

const INK = "var(--color-ink)";
const SOFT = "var(--color-ink-soft)";
const RULE = "var(--color-rule)";
// The charts sit on the bench tint, so halos and hollow markers are filled with it.
const PANEL = "var(--color-bench)";
const WARN = "#b4452b";
const BAND = `color-mix(in srgb, ${WARN} 7%, transparent)`;

const SHORT: Record<string, string> = Object.fromEntries(windowConditions.map((c) => [c.model, c.label]));
const MODELS = windowConditions.map((c) => c.model);
const baseOf = (m: string) => m.split(" (")[0];
const BASES = [...new Set(MODELS.map(baseOf))];
const WINDOWS = [2, 4, 8, 16, 32];
const win = (s: string) => parseInt(s);
const cellsOf = (m: string) => windowCells.filter((c) => c.model === m);
const complete = (c: WindowCell) => !c.gsm8k.startsWith("INCOMPLETE");
const frac = (s: string) => {
  const m = /(\d+)\/(\d+)/.exec(s);
  return m ? [+m[1], +m[2]] : null;
};
const winsOf = (m: string) => [...new Set(cellsOf(m).map((c) => win(c.window)))].sort((a, b) => a - b);
const adjacent = (a: number, b: number) => WINDOWS.indexOf(b) - WINDOWS.indexOf(a) === 1;
const shortName = (m: string) => SHORT[m].split(",")[0];
const gb = (mb: number) => (mb / 1000).toFixed(1);
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const n = s.length;
  return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
};
// x is the window on a log2 scale, 2k to 32k.
const xw = (w: number, l: number, r: number) => l + ((Math.log2(w) - 1) / (5 - 1)) * (r - l);
// Spreads the four phones' marks a little apart at one window, so equal grades do not hide each other.
const dodge = (id: string, phone: boolean) => (chips.findIndex((c) => c.id === id) - 1.5) * (phone ? 3 : 3.5);

type Tip = { x: number; y: number; lines: string[] } | null;
// The props that make an SVG mark a focusable point with a readout.
type PointProps = {
  tabIndex: number;
  role: string;
  "aria-label": string;
  onPointerMove: (e: React.PointerEvent) => void;
  onPointerDown: (e: React.PointerEvent) => void;
  onPointerLeave: () => void;
  onFocus: (e: React.FocusEvent) => void;
  onBlur: () => void;
};
type Pt = (text: string) => PointProps;
type ChartProps = { model: string; pt: Pt; phone: boolean };
type Box = { l: number; r: number; t: number; b: number };

// An × where a run ended early or compared too few prompts.
const Cross = ({ x, y, color, ...rest }: { x: number; y: number; color: string } & PointProps) => (
  <g pointerEvents="all" {...rest}>
    <line x1={x - 4} x2={x + 4} y1={y - 4} y2={y + 4} stroke={color} strokeWidth={2} />
    <line x1={x - 4} x2={x + 4} y1={y + 4} y2={y - 4} stroke={color} strokeWidth={2} />
  </g>
);

function WindowAxis({ l, r, t, b, H, label, fs }: { l: number; r: number; t: number; b: number; H: number; label: string; fs: number }) {
  return (
    <>
      {WINDOWS.map((w) => (
        <g key={w}>
          <line x1={xw(w, l, r)} x2={xw(w, l, r)} y1={t} y2={b} stroke={RULE} />
          <text x={xw(w, l, r)} y={b + 18} textAnchor="middle" fontSize={fs} fill={SOFT} className="tabular-nums">
            {w}k
          </text>
        </g>
      ))}
      <text x={(l + r) / 2} y={H - 6} textAnchor="middle" fontSize={fs + 0.5} fill={SOFT}>
        {label}
      </text>
    </>
  );
}

// ---------- memory ----------
// Lines: the Dimensity 9500s in the speed probe, joined only between neighbouring windows that were both
// measured (Qwen3 ran only 2k and 32k, so its two points stand apart). Marks: the picked model's graded runs
// on the other three phones, where memory after load was logged.
function MemoryChart({ model, pt, phone }: ChartProps) {
  const W = phone ? 330 : 640;
  const H = phone ? 300 : 360;
  const M = phone ? { l: 44, r: 14, t: 16, b: 44 } : { l: 58, r: 20, t: 16, b: 44 };
  const fs = phone ? 11 : 11.5;
  const YMAX = 9000;
  const y = (mb: number) => H - M.b - (mb / YMAX) * (H - M.t - M.b);
  const x = (w: number) => xw(w, M.l, W - M.r);
  const picked = baseOf(model);
  const phones = windowCells.filter((c) => c.model === picked && c.phone !== "D9500s" && !c.phone.endsWith(" repeat") && /^\d+$/.test(c.rss_load));
  const probeTop = Math.max(...windowProbe.filter((p) => p.file.startsWith(picked + "-")).map((p) => p.rss));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`Resident memory after load against exported window, ${SHORT[model]} highlighted`} className="mx-auto w-full max-w-3xl">
      {[0, 2, 4, 6, 8].map((g) => (
        <g key={g}>
          <line x1={M.l} x2={W - M.r} y1={y(g * 1000)} y2={y(g * 1000)} stroke={RULE} />
          <text x={M.l - 8} y={y(g * 1000) + 4} textAnchor="end" fontSize={fs} fill={SOFT} className="tabular-nums">
            {g} GB
          </text>
        </g>
      ))}
      <WindowAxis l={M.l} r={W - M.r} t={M.t} b={H - M.b} H={H} label="Exported context window, tokens" fs={fs} />
      <line x1={M.l} x2={W - M.r} y1={y(6000)} y2={y(6000)} stroke={SOFT} strokeDasharray="4 4" />
      <text x={M.l + 6} y={y(6000) - 6} fontSize={fs} fill={SOFT}>
        {phone ? "6 GB guard limit" : "6 GB, the memory guards' limit on the 12 GB phones"}
      </text>
      {BASES.map((m) => {
        const pts = windowProbe
          .filter((p) => p.file.startsWith(m + "-"))
          .map((p) => [win(p.file.slice(m.length + 1)), p.rss] as const)
          .sort((a, b) => a[0] - b[0]);
        const on = m === picked;
        const col = on ? INK : SOFT;
        const last = pts[pts.length - 1];
        // The lowest line's label goes under its last point, clear of the line above it.
        const lowest = last[1] === Math.min(...BASES.map((b) => Math.max(...windowProbe.filter((p) => p.file.startsWith(b + "-")).map((p) => p.rss))));
        const d = pts
          .slice(1)
          .map((p, i) => (adjacent(pts[i][0], p[0]) ? `M${x(pts[i][0])},${y(pts[i][1])} L${x(p[0])},${y(p[1])}` : ""))
          .join(" ");
        return (
          <g key={m}>
            {d && <path d={d} fill="none" stroke={col} strokeWidth={on ? 2.2 : 1.2} strokeDasharray={on ? undefined : "2 3"} opacity={on ? 1 : 0.7} />}
            {pts.map((p) => {
              const cell = cellsOf(m).find((c) => win(c.window) === p[0]);
              const t = `${shortName(m)} at ${p[0]}k on the Dimensity 9500s\nResident after load ${gb(p[1])} GB\nFile ${cell ? cell.file : "-"}`;
              return <circle key={p[0]} cx={x(p[0])} cy={y(p[1])} r={on ? 5.5 : 4} fill={on ? INK : PANEL} stroke={col} strokeWidth={1.6} {...pt(t)} />;
            })}
            <text
              x={x(last[0]) - 9}
              y={y(last[1]) + (lowest ? (phone ? 27 : 20) : -9)}
              textAnchor="end"
              fontSize={fs}
              fontWeight={on ? 700 : 500}
              fill={col}
              stroke={PANEL}
              strokeWidth={3}
              paintOrder="stroke"
              className="pointer-events-none"
            >
              {shortName(m)} {gb(last[1])} GB
            </text>
            {/* A first point with no line to the next (Qwen3 ran only 2k and 32k) gets its own label. */}
            {pts.length > 1 && !adjacent(pts[0][0], pts[1][0]) && (
              <text
                x={x(pts[0][0]) + 10}
                y={y(pts[0][1]) - 14}
                fontSize={fs}
                fontWeight={on ? 700 : 500}
                fill={col}
                stroke={PANEL}
                strokeWidth={3}
                paintOrder="stroke"
                className="pointer-events-none"
              >
                {shortName(m)} {gb(pts[0][1])} GB
              </text>
            )}
          </g>
        );
      })}
      {phones.map((c) => {
        const ch = chip(c.phone)!;
        const mb = parseInt(c.rss_load, 10);
        const cx = x(win(c.window)) + dodge(c.phone, phone) * 2;
        const far = mb - probeTop > 1000;
        return (
          <g key={`${c.phone} ${c.window}`}>
            <Mark
              shape={ch.shape}
              x={cx}
              y={y(mb)}
              r={4.5}
              fill={ch.color}
              stroke={PANEL}
              strokeWidth={1.2}
              {...pt(`${shortName(picked)} at ${c.window} on the ${ch.name} (${ch.where.split(",")[0]})\nResident after load ${gb(mb)} GB`)}
            />
            {far && (
              <text x={cx - 10} y={y(mb) + 4} textAnchor="end" fontSize={fs} fontWeight={700} fill={INK} stroke={PANEL} strokeWidth={3} paintOrder="stroke" className="pointer-events-none">
                {ch.where.split(",")[0]} {gb(mb)} GB
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

// ---------- speed ----------
// Each turn of a file divided by the same pass and turn of the model's smallest window: the large mark is the
// median of the six, the small dots are the six.
function SpeedChart({ model, pt, phone }: ChartProps) {
  const W = phone ? 330 : 640;
  const H = phone ? 290 : 360;
  const M = phone ? { l: 50, r: 14, t: 16, b: 44 } : { l: 58, r: 20, t: 16, b: 44 };
  const fs = phone ? 11 : 11.5;
  const Y0 = 0.75;
  const Y1 = 1.25;
  const y = (v: number) => H - M.b - ((v - Y0) / (Y1 - Y0)) * (H - M.t - M.b);
  const base = baseOf(model);
  const files = windowProbe.filter((p) => p.file.startsWith(base + "-"));
  const wOf = (f: string) => win(f.slice(base.length + 1));
  const ref = files.reduce((a, b) => (wOf(a.file) <= wOf(b.file) ? a : b)).file;
  const ratios = (f: string, k: "prefill" | "decode") =>
    windowTurns
      .filter((t) => t.file === f)
      .map((t) => t[k] / windowTurns.find((u) => u.file === ref && u.pass === t.pass && u.turn === t.turn)![k]);
  const off = phone ? 6 : 8;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`${SHORT[model]}: prefill and decode speed against its smallest window, six paired turns per window`} className="mx-auto w-full max-w-3xl">
      {[0.8, 0.9, 1, 1.1, 1.2].map((v) => (
        <g key={v}>
          <line x1={M.l} x2={W - M.r} y1={y(v)} y2={y(v)} stroke={v === 1 ? SOFT : RULE} strokeDasharray={v === 1 ? "4 4" : undefined} />
          <text x={M.l - 8} y={y(v) + 4} textAnchor="end" fontSize={fs} fill={SOFT} className="tabular-nums">
            {v.toFixed(2)}
          </text>
        </g>
      ))}
      <WindowAxis l={M.l} r={W - M.r} t={M.t} b={H - M.b} H={H} label="Exported context window, tokens" fs={fs} />
      <text transform={`translate(14 ${(M.t + H - M.b) / 2}) rotate(-90)`} textAnchor="middle" fontSize={fs + 0.5} fill={SOFT}>
        {phone ? "Speed vs smallest window" : "Throughput vs smallest window"}
      </text>
      {files.map((p) => {
        const w = wOf(p.file);
        const x = xw(w, M.l, W - M.r) + (w === WINDOWS[0] ? off + 2 : 0);
        return (
          <g key={p.file}>
            {(["prefill", "decode"] as const).map((k) => {
              const rs = ratios(p.file, k);
              const m = median(rs);
              const xx = x + (k === "prefill" ? -off : off);
              const t = `${shortName(base)} at ${w}k, ${k}\nMedian ${(m * 100).toFixed(1)}% of the ${wOf(ref)}k rate; six turns ${(Math.min(...rs) * 100).toFixed(0)} to ${(Math.max(...rs) * 100).toFixed(0)}%\n${
                k === "prefill" ? `Median ${p.prefill.split(" ")[0]} tok/s, ${p.prefill_ms} ms for 929 tokens` : `Median ${p.decode.split(" ")[0]} tok/s`
              }`;
              return (
                <g key={k}>
                  {p.file !== ref &&
                    rs.map((v, i) => (
                      <circle
                        key={i}
                        cx={xx + (i - 2.5) * (phone ? 1 : 1.4)}
                        cy={y(Math.max(Y0, Math.min(Y1, v)))}
                        r={phone ? 1.8 : 2.2}
                        fill={k === "prefill" ? INK : PANEL}
                        stroke={INK}
                        strokeWidth={k === "prefill" ? 0 : 1}
                        opacity={0.6}
                        className="pointer-events-none"
                      />
                    ))}
                  {k === "prefill" ? (
                    <circle cx={xx} cy={y(m)} r={phone ? 4.5 : 5.5} fill={INK} {...pt(t)} />
                  ) : (
                    <circle cx={xx} cy={y(m)} r={phone ? 5 : 6.5} fill={PANEL} stroke={INK} strokeWidth={2} {...pt(t)} />
                  )}
                </g>
              );
            })}
          </g>
        );
      })}
      {!phone && (
        <text x={M.l + 8} y={M.t + 10} fontSize={11} fill={SOFT}>
          above the dashed line is faster than the smallest window
        </text>
      )}
    </svg>
  );
}

// ---------- small multiples ----------
// Three panels side by side on a wide screen; stacked, each the full width, on a phone.
function panels(phone: boolean, W: number, l: number, r: number, t: number, ph: number, under: number): Box[] {
  const gap = 26;
  const cw = phone ? W - l - r : (W - l - r - 2 * gap) / 3;
  return [0, 1, 2].map((i) =>
    phone ? { l, r: W - r, t: t + i * (ph + under + 30), b: t + i * (ph + under + 30) + ph } : { l: l + i * (cw + gap), r: l + i * (cw + gap) + cw, t, b: t + ph },
  );
}

// ---------- grades ----------
function GradesChart({ model, pt, phone }: ChartProps) {
  const cells = cellsOf(model);
  const strip = cells.some((c) => !complete(c));
  const W = phone ? 330 : 640;
  const L = phone ? 30 : 40;
  const fs = phone ? 10.5 : 11;
  const under = 22 + (strip ? 22 : 0);
  const boxes = panels(phone, W, L, 12, 30, phone ? 120 : 306, under);
  const H = boxes[2].b + under + 4;
  const cens = model.includes("2.6B") && !model.includes("cap");
  const sets = [
    ["gsm8k", "GSM8K"],
    ["ifeval", "IFEval"],
    ["bfcl", "BFCL"],
  ] as const;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`${SHORT[model]}: prompts passed per set against exported window, per chip`} className="mx-auto w-full max-w-3xl">
      {sets.map(([k, label], i) => {
        const bx = boxes[i];
        const y = (v: number) => bx.b - (v / 30) * (bx.b - bx.t);
        const x = (w: number) => xw(w, bx.l + 6, bx.r - 6);
        return (
          <g key={k}>
            {cens && k !== "bfcl" && <rect x={bx.l - 8} y={bx.t - 6} width={bx.r - bx.l + 16} height={bx.b - bx.t + 6} fill={BAND} rx={4} />}
            <text x={bx.l} y={bx.t - 12} fontSize={12} fontWeight={600} fill={INK}>
              {label}
              {cens && k !== "bfcl" && (
                <tspan fontWeight={500} fill={WARN}>
                  {" "}
                  cut short by the cap
                </tspan>
              )}
            </text>
            {[0, 10, 20, 30].map((v) => (
              <g key={v}>
                <line x1={bx.l} x2={bx.r} y1={y(v)} y2={y(v)} stroke={RULE} />
                {(phone || i === 0) && (
                  <text x={bx.l - 6} y={y(v) + 4} textAnchor="end" fontSize={fs} fill={SOFT} className="tabular-nums">
                    {v}
                  </text>
                )}
              </g>
            ))}
            {WINDOWS.map((w) => (
              <text key={w} x={x(w)} y={bx.b + 16} textAnchor="middle" fontSize={fs} fill={SOFT} className="tabular-nums">
                {w}k
              </text>
            ))}
            {strip && (phone || i === 0) && (
              <text x={bx.l} y={bx.b + 38} fontSize={fs} fill={SOFT}>
                stopped, no grade
              </text>
            )}
            {chips.map((c) => {
              const dx = dodge(c.id, phone);
              const mine = cells.filter((cell) => cell.phone === c.id && complete(cell) && frac(cell[k])).sort((a, b) => win(a.window) - win(b.window));
              return (
                <g key={c.id}>
                  {mine.slice(1).map((b, j) => {
                    const a = mine[j];
                    if (!adjacent(win(a.window), win(b.window))) return null;
                    return (
                      <line
                        key={b.window}
                        x1={x(win(a.window)) + dx}
                        y1={y(frac(a[k])![0])}
                        x2={x(win(b.window)) + dx}
                        y2={y(frac(b[k])![0])}
                        stroke={c.color}
                        strokeWidth={1.4}
                        opacity={0.6}
                      />
                    );
                  })}
                  {mine.map((cell) => (
                    <Mark
                      key={cell.window}
                      shape={c.shape}
                      x={x(win(cell.window)) + dx}
                      y={y(frac(cell[k])![0])}
                      r={phone ? 4.5 : 5}
                      fill={c.color}
                      stroke={PANEL}
                      strokeWidth={1.2}
                      {...pt(`${SHORT[model]} at ${cell.window} on the ${c.name}\n${label} ${cell[k]} passed\nCapped replies ${cell.capped}`)}
                    />
                  ))}
                  {cells
                    .filter((cell) => cell.phone === c.id + " repeat" && frac(cell[k]))
                    .map((cell) => (
                      <Mark
                        key={`${cell.window} repeat`}
                        shape={c.shape}
                        x={x(win(cell.window)) + dx}
                        y={y(frac(cell[k])![0])}
                        r={phone ? 6.5 : 7}
                        fill="none"
                        stroke={c.color}
                        strokeWidth={2}
                        pointerEvents="all"
                        {...pt(`${SHORT[model]} at ${cell.window} on the ${c.name}, second run of the same file\n${label} ${cell[k]} passed`)}
                      />
                    ))}
                  {/* A run that ended early has no grade, so its × sits in a strip under the axis, not on the zero line. */}
                  {cells
                    .filter((cell) => cell.phone === c.id && !complete(cell))
                    .map((cell) => {
                      const n = /after (\d+)\/(\d+)/.exec(cell.gsm8k);
                      return (
                        <Cross
                          key={`${cell.window} incomplete`}
                          x={x(win(cell.window)) + dx * 2}
                          y={bx.b + 34}
                          color={c.color}
                          {...pt(`${SHORT[model]} at ${cell.window} on the ${c.name}\nStopped: the process ended after ${n ? n[1] : "?"} of 90 prompts\nResident after load ${cell.rss_load} MB`)}
                        />
                      );
                    })}
                </g>
              );
            })}
            {/* BFCL kept its own 384-token cap, which its calls reached at most once in 30 per cell, so the rerun left it out. */}
            {model.includes("cap") &&
              k === "bfcl" &&
              ["BFCL was not rerun:", "its calls rarely reached", "their 384-token cap"].map((l, j) => (
                <text key={l} x={bx.l + 4} y={(bx.t + bx.b) / 2 - 10 + 15 * j} fontSize={fs + 0.5} fill={SOFT}>
                  {l}
                </text>
              ))}
          </g>
        );
      })}
    </svg>
  );
}

// ---------- identity ----------
function IdentChart({ model, pt, phone }: ChartProps) {
  const W = phone ? 330 : 640;
  const fs = phone ? 10.5 : 11;
  const under = 34;
  const boxes = panels(phone, W, phone ? 38 : 40, 12, 30, phone ? 110 : 306, under);
  const H = boxes[2].b + under + 18;
  const wins = winsOf(model);
  const largest = wins[wins.length - 1];
  const others = wins.slice(0, -1);
  const rows = windowIdent.filter((r) => r.model === model);
  const ctrl = windowControl.filter((r) => r.model === model);
  const kinds = [
    ["raw", "Raw token stream"],
    ["calls", "Parsed tool calls"],
    ["content", "Shown text"],
  ] as const;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`${SHORT[model]}: share of replies identical to the largest window, per phone and window`} className="mx-auto w-full max-w-3xl">
      {kinds.map(([k, label], i) => {
        const bx = boxes[i];
        const y = (v: number) => bx.b - v * (bx.b - bx.t);
        const xs = others.map((w, j) => (others.length > 1 ? bx.l + 10 + (j * (bx.r - bx.l - 20)) / (others.length - 1) : (bx.l + bx.r) / 2));
        return (
          <g key={k}>
            <text x={bx.l} y={bx.t - 12} fontSize={12} fontWeight={600} fill={INK}>
              {label}
            </text>
            {[0, 0.25, 0.5, 0.75, 1].map((v) => (
              <g key={v}>
                <line x1={bx.l} x2={bx.r} y1={y(v)} y2={y(v)} stroke={RULE} />
                {(phone ? v % 0.5 === 0 : i === 0) && (
                  <text x={bx.l - 6} y={y(v) + 4} textAnchor="end" fontSize={fs} fill={SOFT} className="tabular-nums">
                    {Math.round(v * 100)}%
                  </text>
                )}
              </g>
            ))}
            {others.map((w, j) => (
              <text key={w} x={xs[j]} y={bx.b + 20} textAnchor="middle" fontSize={fs} fill={SOFT} className="tabular-nums">
                {w}k
              </text>
            ))}
            {(phone ? i === 2 : i === 1) && (
              <text x={(bx.l + bx.r) / 2} y={H - 4} textAnchor="middle" fontSize={fs + 0.5} fill={SOFT}>
                Window compared with the {largest}k export
              </text>
            )}
            {ctrl.map((c) => {
              const p = parseIdentity(c.identity);
              if (!p || !p[k][1]) return null;
              const v = p[k][0] / p[k][1];
              const ch = chip(c.phone);
              return (
                <line
                  key={`${c.window} ${c.phone}`}
                  x1={bx.l}
                  x2={bx.r}
                  y1={y(v)}
                  y2={y(v)}
                  stroke={ch ? ch.color : SOFT}
                  strokeDasharray="4 4"
                  strokeWidth={1.4}
                  pointerEvents="stroke"
                  {...pt(`${SHORT[model]} ${c.window}, same file twice on the ${ch ? ch.name : c.phone}\n${label}: ${p[k][0]} of ${p[k][1]} identical`)}
                />
              );
            })}
            {rows.map((rw) => {
              const rep = rw.phone.endsWith(" repeat");
              const ch = chip(rw.phone.replace(" repeat", ""));
              if (!ch) return null;
              return (
                <g key={rw.phone}>
                  {rw.values.map((val, j) => {
                    const p = parseIdentity(val);
                    if (!p || !p[k][1]) return null;
                    const v = p[k][0] / p[k][1];
                    const t = `${SHORT[model]}, ${others[j]}k against ${largest}k on the ${ch.name}${rep ? " (second run of the " + others[j] + "k)" : ""}\n${label}: ${p[k][0]} of ${p[k][1]} identical`;
                    const full = p[k][1] >= (k === "calls" ? 30 : model.includes("cap") ? 60 : 90);
                    if (!full) {
                      return (
                        <Cross
                          key={j}
                          x={xs[j] + dodge(ch.id, phone) * 2.5}
                          y={y(v)}
                          color={ch.color}
                          {...pt(`${t}\nOnly ${p[k][1]} prompts were completed by both runs: not a full comparison`)}
                        />
                      );
                    }
                    return rep ? (
                      <Mark key={j} shape={ch.shape} x={xs[j]} y={y(v)} r={phone ? 6.5 : 7} fill="none" stroke={ch.color} strokeWidth={2} pointerEvents="all" {...pt(t)} />
                    ) : (
                      <Mark key={j} shape={ch.shape} x={xs[j]} y={y(v)} r={phone ? 4.5 : 5} fill={ch.color} stroke={PANEL} strokeWidth={1.2} {...pt(t)} />
                    );
                  })}
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}

// ---------- the picker, captions and legends ----------
const Ring = () => (
  <svg aria-hidden width={14} height={14} viewBox="0 0 14 14">
    <circle cx={7} cy={7} r={5.5} fill="none" stroke={INK} strokeWidth={2} />
  </svg>
);
const Disc = () => (
  <svg aria-hidden width={12} height={12} viewBox="0 0 12 12">
    <circle cx={6} cy={6} r={4.5} fill={INK} />
  </svg>
);
const Dots = () => (
  <svg aria-hidden width={14} height={12} viewBox="0 0 14 12">
    {[2, 6, 10].map((x, i) => (
      <circle key={x} cx={x} cy={i === 1 ? 4 : 8} r={1.8} fill={INK} opacity={0.6} />
    ))}
  </svg>
);
const Dash = () => (
  <svg aria-hidden width={18} height={4} viewBox="0 0 18 4">
    <line x1={0} x2={18} y1={2} y2={2} stroke={SOFT} strokeWidth={2} strokeDasharray="4 3" />
  </svg>
);
const Key = ({ children }: { children: React.ReactNode }) => (
  <p className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-ink-soft">{children}</p>
);
const Entry = ({ children }: { children: React.ReactNode }) => <span className="inline-flex items-center gap-2">{children}</span>;

// The wide drawing from sm up, the phone drawing below it.
const Both = ({ draw }: { draw: (phone: boolean) => React.ReactNode }) => (
  <>
    <div className="mt-4 hidden sm:block">{draw(false)}</div>
    <div className="mt-4 sm:hidden">{draw(true)}</div>
  </>
);

function Panel({ title, caption, children }: { title: string; caption: React.ReactNode; children: React.ReactNode }) {
  return (
    <figure className="min-w-0 rounded-[1.5rem] bg-bench p-5 sm:p-6">
      <h3 className="display text-xl">{title}</h3>
      <p className="mt-1 text-sm leading-6 text-ink-soft">{caption}</p>
      {children}
    </figure>
  );
}

// "2k, 4k and 32k", or "all five windows".
const listWins = (ws: number[]) =>
  ws.length === WINDOWS.length ? "all five windows" : ws.length === 1 ? `${ws[0]}k` : `${ws.slice(0, -1).map((w) => `${w}k`).join(", ")} and ${ws[ws.length - 1]}k`;

// Qwen3 1.7B at 32k right after load: the three 12 GB phones against the 16 GB Pixel (Tensor G5).
const qwen32 = windowCells.filter((c) => c.model === "Qwen3-1.7B-8da4w" && c.window === "32k" && !c.phone.endsWith(" repeat"));
const pixel = parseInt(qwen32.find((c) => c.phone === "Tensor G5")!.rss_load, 10);
const twelve = qwen32.filter((c) => c.phone !== "Tensor G5").map((c) => parseInt(c.rss_load, 10));
// Its record of the conversation alone, at 224 KB a token over 32,768 tokens: exactly 7 GiB, said as about 7 GB.
const qwenKvGb = Math.round((qwenKvKbPerToken * 32768) / 1024 / 1024);
const qwenFile = parseInt(qwen32[0].file, 10);

export default function WindowFigures() {
  const [model, setModel] = useState(MODELS[0]);
  const [tip, setTip] = useState<Tip>(null);
  const box = useRef<HTMLDivElement>(null);
  const show = (at: { clientX: number; clientY: number }, lines: string[]) => {
    const r = box.current!.getBoundingClientRect();
    setTip({ x: Math.max(160, Math.min(at.clientX - r.left, r.width - 160)), y: at.clientY - r.top, lines });
  };
  const hide = () => setTip(null);
  const pt: Pt = (text) => {
    const lines = text.split("\n");
    return {
      tabIndex: 0,
      role: "img",
      "aria-label": lines.join(". "),
      onPointerMove: (e) => show(e, lines),
      onPointerDown: (e) => show(e, lines),
      onPointerLeave: hide,
      onFocus: (e) => {
        const r = e.currentTarget.getBoundingClientRect();
        show({ clientX: r.left + r.width / 2, clientY: r.top }, lines);
      },
      onBlur: hide,
    };
  };

  const base = baseOf(model);
  const hasRep = cellsOf(model).some((c) => c.phone.endsWith(" repeat"));
  const ranOn = (cloud: boolean) =>
    [...new Set(cellsOf(model).filter((c) => c.phone.startsWith("D9500s") !== cloud).map((c) => win(c.window)))].sort((a, b) => a - b);
  const memCap = `Memory each test process held right after the export loaded. Lines: the Dimensity 9500s during the speed probe in the next chart, the picked model drawn solid and joined only where neighbouring windows were both measured. Marks: the picked model's graded runs on the other phones. Qwen3 at 32k reserves about ${qwenKvGb} GB for its record of the conversation alone: the 16 GB Pixel held ${gb(pixel)} GB, that cache plus the ${gb(qwenFile)} GB file, while the three 12 GB phones read ${gb(Math.min(...twelve))} to ${gb(Math.max(...twelve))} GB, so part of that reservation was not held in memory there.`;
  const speedCap =
    "Each window's speed reading the prompt (prefill) and writing the reply one token at a time (decode), divided by the same turn on the model's smallest window in the same pass: six paired turns per file, on the Dimensity 9500s. Large marks are the medians, small dots the six turns." +
    (base.startsWith("LFM2.5-1.2B") ? " The dots near 1.20 at every window come from two slow turns of the 2k file, which every window is divided by." : "");
  const dWins = listWins(ranOn(false));
  const cloudWins = listWins(ranOn(true));
  const gradesCap =
    `Prompts passed out of 30 per set. ${dWins === cloudWins ? `Every phone ran ${dWins}` : `The Dimensity 9500s ran ${dWins}; the cloud phones ran ${cloudWins}`}. Lines join only neighbouring windows that were both measured, so an effect between two measured windows is not ruled out.` +
    (hasRep ? "" : " No same-file repeat was run for this condition.");
  const identCap =
    "How many replies came back exactly the same as the largest window's: every token generated, the function calls the OpenWeights app would run (BFCL prompts only), and the text a user would see. " +
    (hasRep ? "Dashed lines are the same file run twice on the phone of that colour. " : "") +
    "No maths reply ever matched another run token for token, between windows or between repeats, so most matches are function calls.";
  const identRows = windowIdent.filter((r) => r.model === model);
  const early = identRows.some((rw) =>
    rw.values.some((v) => {
      const p = parseIdentity(v);
      return p && p.raw[1] && p.raw[1] < 90;
    }),
  );
  const identFoot = model.includes("cap")
    ? "No instruction reply matched either."
    : model.includes("2.6B")
      ? "Every Shown text match here is a function call with no text to show; the reasoning before each answer never matched token for token."
      : early
        ? "× a run that ended early: only the 6 to 12 prompts both runs completed are compared."
        : "";

  return (
    <div ref={box} className="relative">
      <div role="group" aria-label="Model" className="flex flex-wrap gap-2">
        {windowConditions.map((c) => (
          <button
            key={c.model}
            type="button"
            aria-pressed={c.model === model}
            onClick={() => {
              setModel(c.model);
              hide();
              // Open the picked condition's table under "Every number", as the original did.
              document.querySelectorAll<HTMLDetailsElement>("details[data-model]").forEach((d) => {
                if (d.dataset.model === c.model) d.open = true;
              });
            }}
            className={`rounded-full border px-4 py-2 text-sm ${c.model === model ? "border-ink bg-ink text-white" : "border-rule bg-white hover:border-ink"}`}
          >
            {c.label}
          </button>
        ))}
      </div>
      <div className="mt-8 grid items-start gap-6">
        <Panel title="Memory after load" caption={memCap}>
          <Both draw={(phone) => <MemoryChart model={model} pt={pt} phone={phone} />} />
          <Key>
            {chips
              .filter((c) => c.id !== "D9500s")
              .map((c) => (
                <ChipKey key={c.id} id={c.id} />
              ))}
          </Key>
        </Panel>
        <Panel title="Speed, paired probe" caption={speedCap}>
          <Both draw={(phone) => <SpeedChart model={model} pt={pt} phone={phone} />} />
          <Key>
            <Entry>
              <Disc />
              Prefill
            </Entry>
            <Entry>
              <Ring />
              Decode
            </Entry>
            <Entry>
              <Dots />
              Six paired turns
            </Entry>
            <Entry>1.00 means no difference</Entry>
          </Key>
        </Panel>
        <Panel title="Grades by window" caption={gradesCap}>
          <Both draw={(phone) => <GradesChart model={model} pt={pt} phone={phone} />} />
          <Key>
            {chips.map((c) => (
              <ChipKey key={c.id} id={c.id} />
            ))}
            {hasRep && (
              <Entry>
                <Ring />
                Second run, same file
              </Entry>
            )}
          </Key>
        </Panel>
        <Panel title="Identical replies" caption={identCap}>
          <Both draw={(phone) => <IdentChart model={model} pt={pt} phone={phone} />} />
          {identFoot && <p className="mt-2 text-xs leading-5 text-ink-soft">{identFoot}</p>}
          <Key>
            {chips.map((c) => (
              <ChipKey key={c.id} id={c.id} />
            ))}
            {hasRep && (
              <Entry>
                <Dash />
                Same file run twice
              </Entry>
            )}
            <Entry>× fewer prompts than the full set</Entry>
          </Key>
        </Panel>
      </div>
      {tip && (
        <div
          role="status"
          className="pointer-events-none absolute z-10 w-max max-w-xs -translate-x-1/2 -translate-y-full rounded-lg border border-rule bg-white px-3 py-2 text-xs leading-5 shadow-sm"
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
