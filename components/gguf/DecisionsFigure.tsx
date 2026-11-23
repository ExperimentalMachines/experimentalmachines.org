import { countInterval, engineSplit, flipSplit, type Split } from "@/components/gguf/opengrad";
import { ggufRecommended, ggufRows } from "@/lib/gguf";
import { ggufBf16Conditions, ggufBf16Decisions, ggufBf16QuantFlips } from "@/lib/gguf-bf16";

// Decisions changed against the llama.cpp BF16 GGUF, one bar per file in the throughput chart's order (smallest
// file first), with the move to vLLM (the same unquantized weights on vLLM and an H200: engine, GPU and kernels all
// change, so the bar is named for the whole setup, not the engine) placed by its count between
// Q6_K and Q8_0. Each bar is split by what the change did, and its whisker is an exact 95% interval on the total, so
// counts whose whiskers overlap read as not clearly different. Wide drawing from md up, a narrower one below.
const INK = "var(--color-ink)";
const SOFT = "var(--color-ink-soft)";
const RULE = "var(--color-rule)";
const BENCH = "var(--color-bench)";
const BROKE = "var(--color-blue)";
const FIXED = "color-mix(in srgb, var(--color-blue) 35%, white)";
const LATERAL = "#c3c8d0";

const n = ggufBf16Decisions.examples;
const flips = new Map(ggufBf16QuantFlips.map((r) => [r.rung, r.flips]));
const bySize = ggufRows.filter((r) => r.format !== "BF16").sort((a, b) => a.bytes - b.bytes);

type Row = { label: string; total: number; split: Split; engine: boolean; ci: [number, number] };
const rows: Row[] = [];
for (const r of bySize) {
  if (r.format === "Q8_0") rows.push({ label: `vLLM, ${ggufBf16Conditions.vllm.gpuShort}`, total: ggufBf16Decisions.flips, split: engineSplit, engine: true, ci: countInterval(ggufBf16Decisions.flips, n) });
  const total = flips.get(r.format)!;
  rows.push({ label: r.format, total, split: flipSplit[r.format], engine: false, ci: countInterval(total, n) });
}

const segments = [
  { key: "broke" as const, fill: BROKE, name: "was right, now wrong" },
  { key: "fixed" as const, fill: FIXED, name: "was wrong, now right" },
  { key: "lateral" as const, fill: LATERAL, name: "wrong both ways" },
];

const MAX = 660;
const ticks = [0, 200, 400, 600];
const TOP = 56;

const label = `Decisions changed out of ${n.toLocaleString("en-US")} test prompts, against the llama.cpp BF16 GGUF, smallest file first: ${rows
  .map((r) => `${r.label} ${r.total} (95% interval ${Math.round(r.ci[0])} to ${Math.round(r.ci[1])}; ${r.split.broke} now wrong, ${r.split.fixed} now right, ${r.split.lateral} wrong both ways)`)
  .join("; ")}.`;

function Chart({ W, LABEL, ROW, font, className }: { W: number; LABEL: number; ROW: number; font: number; className: string }) {
  const width = W - LABEL - (W > 500 ? 50 : 36);
  const xs = (v: number) => LABEL + (v / MAX) * width;
  const bottom = TOP + rows.length * ROW;
  const H = bottom + 36;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className={className}>
      <text x={LABEL} y={20} fontSize={font + 1} fontWeight={600} fill={INK}>
        Decisions changed, of {n.toLocaleString("en-US")}
      </text>
      <text x={LABEL} y={38} fontSize={font} fill={SOFT}>
        against the llama.cpp BF16 GGUF
      </text>
      {rows.map((r, i) =>
        r.engine ? <rect key="band" x={0} y={TOP + i * ROW} width={W} height={ROW} fill={BENCH} /> : null,
      )}
      {ticks.map((t) => (
        <g key={t} fontSize={font}>
          <line x1={xs(t)} x2={xs(t)} y1={TOP - 8} y2={bottom} stroke={RULE} />
          <text x={xs(t)} y={bottom + 18} textAnchor="middle" fill={SOFT}>
            {t}
          </text>
        </g>
      ))}
      {rows.map((r, i) => {
        const y = TOP + i * ROW;
        let at = 0;
        return (
          <g key={r.label} className="group" fontSize={font}>
            {segments.map((s) => {
              const v = r.split[s.key];
              const x = xs(at);
              at += v;
              return <rect key={s.key} x={x} y={y + 5} width={Math.max(0, xs(at) - x)} height={ROW - 10} fill={s.fill} className="opacity-90 group-hover:opacity-100" />;
            })}
            <line x1={xs(r.ci[0])} x2={xs(r.ci[1])} y1={y + ROW / 2} y2={y + ROW / 2} stroke={INK} strokeWidth={1.5} />
            <line x1={xs(r.ci[0])} x2={xs(r.ci[0])} y1={y + ROW / 2 - 4} y2={y + ROW / 2 + 4} stroke={INK} strokeWidth={1.5} />
            <line x1={xs(r.ci[1])} x2={xs(r.ci[1])} y1={y + ROW / 2 - 4} y2={y + ROW / 2 + 4} stroke={INK} strokeWidth={1.5} />
            <text x={xs(r.ci[1]) + 6} y={y + ROW / 2 + 4} fill={INK} fontWeight={r.engine || r.label === ggufRecommended ? 600 : 400} className="tabular-nums">
              {r.total}
            </text>
            <text x={0} y={y + ROW / 2 + 4} fill={INK} fontWeight={r.engine || r.label === ggufRecommended ? 600 : 400}>
              {r.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function DecisionsFigure() {
  return (
    <div>
      <ul className="mb-4 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-soft">
        {segments.map((s) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-3.5 rounded-[2px]" style={{ backgroundColor: s.fill }} aria-hidden />
            {s.name}
          </li>
        ))}
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-0 w-3.5 border-t-[1.5px] border-ink" aria-hidden />
          95% interval
        </li>
      </ul>
      <Chart W={760} LABEL={140} ROW={27} font={12} className="hidden w-full md:block" />
      <Chart W={340} LABEL={86} ROW={24} font={11.5} className="w-full max-w-[32rem] md:hidden" />
    </div>
  );
}
