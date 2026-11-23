import { ggufRecommended, ggufRows } from "@/lib/gguf";

// Two panels on one axis of formats: generation (128 tokens) and prompt processing (2,048 tokens), tokens per
// second on one A100. Formats run from smallest file to largest, BF16 last. The dashed line in each panel is BF16,
// so every bar reads against the unquantized model. Whiskers are one standard deviation over the repetitions.
// From md up the panels sit side by side and share one column of labels; below md they stack, each with its own
// labels, in a narrower drawing, so a phone sees both without panning and no text falls under 10 px.
const INK = "var(--color-ink)";
const BLUE = "var(--color-blue)";
const SOFT = "var(--color-ink-soft)";
const RULE = "var(--color-rule)";
const ROW_WIDE = 27;
const ROW_NARROW = 24;
const TOP = 58;

const panelsOf = [
  { key: "tg" as const, sd: "tgSd" as const, title: "Generation, 128 tokens", max: 400, ticks: [0, 100, 200, 300, 400] },
  { key: "pp" as const, sd: "ppSd" as const, title: "Prompt, 2,048 tokens", max: 26000, ticks: [0, 10000, 20000] },
];

const rows = [...ggufRows].sort((a, b) => (a.format === "BF16" ? 1 : b.format === "BF16" ? -1 : a.bytes - b.bytes));
const bf16 = ggufRows.find((r) => r.format === "BF16")!;
const quant = rows.filter((r) => r !== bf16);
const fmt = (v: number) => v.toLocaleString("en-US", { maximumFractionDigits: 1 });

type Panel = (typeof panelsOf)[number] & { x0: number; y0: number; width: number };

function Labels({ y0, row, font }: { y0: number; row: number; font: number }) {
  return rows.map((r, i) => (
    <text key={r.format} x={0} y={y0 + TOP + i * row + row / 2 + 4} fontSize={font} fill={INK} fontWeight={r.format === ggufRecommended || r.format === "BF16" ? 600 : 400}>
      {r.format}
      <tspan fill={SOFT} fontWeight={400}>
        {` ${r.gib.toFixed(2)} GiB`}
      </tspan>
    </text>
  ));
}

function Bars({ p, row, font }: { p: Panel; row: number; font: number }) {
  const xs = (v: number) => p.x0 + (v / p.max) * p.width;
  const bottom = p.y0 + TOP + rows.length * row;
  return (
    <g>
      <text x={p.x0} y={p.y0 + 20} fontSize={font + 1} fontWeight={600} fill={INK}>
        {p.title}
      </text>
      <text x={p.x0} y={p.y0 + 38} fontSize={font} fill={SOFT}>
        tokens per second
      </text>
      {p.ticks.map((t) => (
        <g key={t} fontSize={font}>
          <line x1={xs(t)} x2={xs(t)} y1={p.y0 + TOP - 8} y2={bottom} stroke={RULE} />
          <text x={xs(t)} y={bottom + 18} textAnchor="middle" fill={SOFT}>
            {t.toLocaleString("en-US")}
          </text>
        </g>
      ))}
      <line x1={xs(bf16[p.key])} x2={xs(bf16[p.key])} y1={p.y0 + TOP - 8} y2={bottom} stroke={INK} strokeDasharray="4 4" />
      {rows.map((r, i) => {
        const y = p.y0 + TOP + i * row;
        const isBase = r.format === "BF16";
        const v = r[p.key];
        const sd = r[p.sd];
        return (
          <g key={r.format} className="group" fontSize={font}>
            <rect x={p.x0} y={y + 5} width={xs(v) - p.x0} height={row - 10} fill={isBase ? INK : BLUE} className="opacity-85 group-hover:opacity-100" />
            <line x1={xs(Math.max(0, v - sd))} x2={xs(v + sd)} y1={y + row / 2} y2={y + row / 2} stroke={isBase ? SOFT : INK} strokeWidth={1.5} />
            <text x={xs(v + sd) + 6} y={y + row / 2 + 4} fill={INK} className="tabular-nums group-hover:font-semibold">
              {fmt(v)}
            </text>
          </g>
        );
      })}
    </g>
  );
}

const label = `Tokens per second for each GGUF format on one A100. BF16 generates ${fmt(bf16.tg)} and processes ${fmt(bf16.pp)} prompt tokens per second; the quantized formats generate ${fmt(Math.min(...quant.map((r) => r.tg)))} to ${fmt(Math.max(...quant.map((r) => r.tg)))} and process ${fmt(Math.min(...quant.map((r) => r.pp)))} to ${fmt(Math.max(...quant.map((r) => r.pp)))}.`;

function Wide() {
  const W = 760;
  const LABEL = 118;
  const GAP = 44;
  const width = (W - LABEL - GAP - 20) / 2;
  const H = TOP + rows.length * ROW_WIDE + 36;
  const panels: Panel[] = panelsOf.map((p, i) => ({ ...p, x0: LABEL + i * (width + GAP), y0: 0, width }));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="hidden w-full md:block">
      {panels.map((p) => (
        <Bars key={p.key} p={p} row={ROW_WIDE} font={12} />
      ))}
      <Labels y0={0} row={ROW_WIDE} font={12.5} />
    </svg>
  );
}

function Narrow() {
  const W = 340;
  const LABEL = 106;
  const width = W - LABEL - 48;
  const block = TOP + rows.length * ROW_NARROW + 36;
  const GAP = 28;
  const H = 2 * block + GAP;
  const panels: Panel[] = panelsOf.map((p, i) => ({ ...p, x0: LABEL, y0: i * (block + GAP), width }));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="w-full max-w-[32rem] md:hidden">
      {panels.map((p) => (
        <g key={p.key}>
          <Bars p={p} row={ROW_NARROW} font={11.5} />
          <Labels y0={p.y0} row={ROW_NARROW} font={11.5} />
        </g>
      ))}
    </svg>
  );
}

export default function ThroughputFigure() {
  return (
    <div>
      <Wide />
      <Narrow />
    </div>
  );
}
