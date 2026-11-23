"use client";

import { useRef, useState } from "react";
import { latencyChips as chips, latencyEightBit, latencyModels as models, latencyPromptTokens, type LatencyPoint } from "@/lib/openweights-latency";

// The latency study's figure: every model on every chip as a dumbbell grid. Each row is one chip, its llama.cpp
// disc joined to its ExecuTorch ring, in two columns: prompt-reading time (the engine's median prefill time) and
// time per output token, both on log scales. From sm up the two columns sit side by side in one drawing; on a
// phone each column is its own narrower drawing, stacked, so nothing pans and the text stays at 10 px or more.
// A model whose pair is not like for like says so on its name row: an 8-bit llama.cpp file, or more prompt tokens
// on ExecuTorch for the same questions. The runtime is the colour, as on the homepage: cobalt for ExecuTorch,
// grey for llama.cpp. Hover or tap a point for its numbers; the table below the figure has every number.

const ET = "var(--color-blue)";
const LLAMA = "var(--color-ink-soft)";
const INK = "var(--color-ink)";
const SOFT = "var(--color-ink-soft)";
const RULE = "var(--color-rule)";
const log = Math.log10;

type Col = { key: "ttft" | "tpot"; label: string; scale: [number, number]; ticks: number[]; f: (p: LatencyPoint) => string };

const COLS: Col[] = [
  {
    key: "ttft",
    label: "Prompt-reading time, s",
    scale: [0.25, 20],
    ticks: [0.3, 1, 3, 10],
    f: (p) => `prompt read in ${p.ttft.toFixed(2)} s, ${p.prefill} tok/s`,
  },
  {
    key: "tpot",
    label: "Time per token, ms",
    scale: [15, 300],
    ticks: [20, 50, 100, 200],
    f: (p) => `${p.tpot} ms a token, ${(1000 / p.tpot).toFixed(1)} tok/s`,
  },
];

// Why a pair is not like for like, said on the model's name row. More tokens counts from a fifth more, which
// leaves out the three models whose counts differ by 4 or fewer.
const notes = models.map((m) => {
  if (m.name === latencyEightBit) return "llama.cpp file is 8-bit";
  const t = latencyPromptTokens.find((x) => x.name === m.name);
  return t && t.et / t.llama >= 1.2 ? `ExecuTorch read ${(t.et / t.llama).toFixed(1)}× the tokens` : null;
});

// Sizes in drawing units. The wide drawing renders at 544 px or more from sm up (11.5 units ≥ 10.4 px); the narrow
// one at about its own width on a phone (340 units in a 358 px column).
type Layout = { width: number; left: number; gap: number; row: number; top: number; groupGap: number; text: number; name: number };
const WIDE: Layout = { width: 600, left: 112, gap: 28, row: 19, top: 44, groupGap: 16, text: 11.5, name: 12.5 };
const NARROW: Layout = { width: 340, left: 92, gap: 0, row: 20, top: 26, groupGap: 14, text: 11.5, name: 12.5 };

type Tip = { x: number; y: number; lines: string[] } | null;
type Show = (e: React.PointerEvent, lines: string[]) => void;

// Where each model's name row and each chip's row sit, top to bottom, and the drawing's height.
function place(L: Layout) {
  const groups: { model: (typeof models)[number]; mi: number; top: number; rows: { c: (typeof chips)[number]; i: number; y: number }[]; divider: number | null }[] = [];
  let y = L.top + 8;
  models.forEach((model, mi) => {
    const top = y;
    y += L.row - 2;
    const rows = chips.map((c, i) => ({ c, i, y: y + i * L.row }));
    y += chips.length * L.row + L.groupGap;
    groups.push({ model, mi, top, rows, divider: mi < models.length - 1 ? y - L.groupGap / 2 - 2 : null });
  });
  return { groups, height: y - L.groupGap + 8 };
}
const PLACED = new Map([WIDE, NARROW].map((L) => [L, place(L)]));

function Dumbbells({ cols, L, label, show, hide }: { cols: Col[]; L: Layout; label: string; show: Show; hide: () => void }) {
  const colW = (L.width - L.left - 14 - L.gap * (cols.length - 1)) / cols.length;
  const x0 = (k: number) => L.left + k * (colW + L.gap);
  const sx = (v: number, k: number) => x0(k) + ((log(v) - log(cols[k].scale[0])) / (log(cols[k].scale[1]) - log(cols[k].scale[0]))) * colW;
  const { groups, height } = PLACED.get(L)!;

  return (
    <svg viewBox={`0 0 ${L.width} ${height}`} role="img" aria-label={label} className="block w-full">
      {cols.map((col, k) => (
        <g key={col.key}>
          {cols.length > 1 && (
            <text x={x0(k)} y={12} fontSize={L.name} fontWeight={600} fill={SOFT}>
              {col.label}
            </text>
          )}
          {col.ticks.map((t) => {
            const x = sx(t, k);
            return (
              <g key={t}>
                <line x1={x} x2={x} y1={L.top - 6} y2={height - 4} stroke={RULE} />
                <text x={x} y={L.top - 10} textAnchor="middle" fontSize={L.text} fill={SOFT} className="tabular-nums">
                  {t}
                </text>
              </g>
            );
          })}
        </g>
      ))}
      {groups.map((g) => (
        <g key={g.model.name}>
          <text x={8} y={g.top + 6} fontSize={L.name} fontWeight={600} fill={INK}>
            {g.model.name}
          </text>
          {notes[g.mi] && (
            <text x={L.width - 12} y={g.top + 6} textAnchor="end" fontSize={L.text} fill={SOFT}>
              {notes[g.mi]}
            </text>
          )}
          {g.rows.map(({ c, i, y: ry }) => {
            const a = g.model.llama[i];
            const b = g.model.et[i];
            const head = `${g.model.name}, ${c.name}`;
            return (
              <g key={c.name}>
                <text x={L.left - 8} y={ry + 4} textAnchor="end" fontSize={L.text} fill={SOFT}>
                  {c.short}
                </text>
                {cols.map((col, k) => {
                  const xa = sx(a[col.key], k);
                  const xb = sx(b[col.key], k);
                  const both = [head, `llama.cpp: ${col.f(a)}`, `ExecuTorch: ${col.f(b)}`];
                  const on = { onPointerMove: (e: React.PointerEvent) => show(e, both), onPointerDown: (e: React.PointerEvent) => show(e, both), onPointerLeave: hide };
                  return (
                    <g key={col.key}>
                      <line x1={xa} x2={xb} y1={ry} y2={ry} stroke={INK} strokeOpacity={0.3} strokeWidth={1.5} />
                      <circle cx={xb} cy={ry} r={6} fill="none" stroke={ET} strokeWidth={1.8} pointerEvents="all" {...on} />
                      <circle cx={xa} cy={ry} r={3.8} fill={LLAMA} {...on} />
                    </g>
                  );
                })}
              </g>
            );
          })}
          {g.divider !== null && <line x1={8} x2={L.width - 12} y1={g.divider} y2={g.divider} stroke={RULE} />}
        </g>
      ))}
    </svg>
  );
}

const Key = () => (
  <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-soft">
    <span className="inline-flex items-center gap-2">
      <svg aria-hidden width={14} height={14} viewBox="0 0 14 14">
        <circle cx={7} cy={7} r={5} fill={LLAMA} />
      </svg>
      llama.cpp, GGUF
    </span>
    <span className="inline-flex items-center gap-2">
      <svg aria-hidden width={16} height={16} viewBox="0 0 16 16">
        <circle cx={8} cy={8} r={6} fill="none" stroke={ET} strokeWidth={2.2} />
      </svg>
      ExecuTorch
    </span>
  </p>
);

const aria = (what: string) => `${what} for five models on five phone chips, llama.cpp beside ExecuTorch. The table below lists every value.`;

export default function LatencyFigures() {
  const [tip, setTip] = useState<Tip>(null);
  const box = useRef<HTMLDivElement>(null);
  const show: Show = (e, lines) => {
    const r = box.current!.getBoundingClientRect();
    // Kept far enough from either edge that a readout up to 18rem wide stays inside a phone's column.
    const half = Math.min(150, r.width / 2);
    setTip({ x: Math.max(half, Math.min(e.clientX - r.left, r.width - half)), y: e.clientY - r.top, lines });
  };
  const hide = () => setTip(null);
  return (
    <div ref={box} className="relative">
      <Key />
      <div className="mx-auto mt-6 hidden max-w-3xl sm:block">
        <Dumbbells cols={COLS} L={WIDE} label={aria("Prompt-reading time and time per output token")} show={show} hide={hide} />
      </div>
      <div className="mt-6 space-y-10 sm:hidden">
        {COLS.map((col) => (
          <div key={col.key} className="mx-auto max-w-[26rem]">
            <p className="text-sm font-medium text-ink">{col.label}</p>
            <div className="mt-2">
              <Dumbbells cols={[col]} L={NARROW} label={aria(col.key === "ttft" ? "Prompt-reading time" : "Time per output token")} show={show} hide={hide} />
            </div>
          </div>
        ))}
      </div>
      {tip && (
        <div
          role="status"
          className="pointer-events-none absolute z-10 w-max max-w-[18rem] -translate-x-1/2 -translate-y-full rounded-lg border border-rule bg-white px-3 py-2 text-xs leading-5 shadow-sm"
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
