import { ggufBf16Conditions, ggufBf16Mixed } from "@/lib/gguf-bf16";

// vLLM on an H200 serving the BF16 checkpoint, output tokens a second on the mixed shape at each load. No line for
// the llama.cpp run on the A100: engine, GPU and load all differ, and the post says not to compare them. Wide
// drawing from md up, a narrower one below, so a phone sees every bar without panning.
const INK = "var(--color-ink)";
const BLUE = "var(--color-blue)";
const SOFT = "var(--color-ink-soft)";
const RULE = "var(--color-rule)";

const MAX = 9000;
const ticks = [0, 2000, 4000, 6000, 8000];
const TOP = 56;
const peak = ggufBf16Mixed[ggufBf16Mixed.length - 1];
const fmt = (v: number, d = 0) => v.toLocaleString("en-US", { maximumFractionDigits: d });

const label = `vLLM on an ${ggufBf16Conditions.vllm.gpu} serving the same weights: output tokens per second on a mixed shape, rising from ${ggufBf16Mixed[0].outputTps} at one request to ${peak.outputTps} at ${peak.concurrency} at once.`;

function Chart({ W, LABEL, ROW, font, className }: { W: number; LABEL: number; ROW: number; font: number; className: string }) {
  const width = W - LABEL - (W > 500 ? 70 : 52);
  const xs = (v: number) => LABEL + (v / MAX) * width;
  const bottom = TOP + ggufBf16Mixed.length * ROW;
  const H = bottom + 36;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className={className}>
      <text x={LABEL} y={20} fontSize={font + 1} fontWeight={600} fill={INK}>
        vLLM on {ggufBf16Conditions.vllm.gpu}, mixed shape
      </text>
      <text x={LABEL} y={38} fontSize={font} fill={SOFT}>
        output tokens per second
      </text>
      {ticks.map((t) => (
        <g key={t} fontSize={font}>
          <line x1={xs(t)} x2={xs(t)} y1={TOP - 8} y2={bottom} stroke={RULE} />
          <text x={xs(t)} y={bottom + 18} textAnchor="middle" fill={SOFT}>
            {fmt(t)}
          </text>
        </g>
      ))}
      {ggufBf16Mixed.map((r, i) => {
        const y = TOP + i * ROW;
        return (
          <g key={r.concurrency} className="group" fontSize={font}>
            <rect x={LABEL} y={y + 5} width={Math.max(1, xs(r.outputTps) - LABEL)} height={ROW - 10} fill={BLUE} className="opacity-85 group-hover:opacity-100" />
            <text x={xs(r.outputTps) + 6} y={y + ROW / 2 + 4} fill={INK} className="tabular-nums group-hover:font-semibold">
              {fmt(r.outputTps, 1)}
            </text>
            <text x={0} y={y + ROW / 2 + 4} fill={INK}>
              {r.concurrency === 1 ? "1 request" : `${r.concurrency} at once`}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function ServingFigure() {
  return (
    <div>
      <Chart W={760} LABEL={140} ROW={27} font={12} className="hidden w-full md:block" />
      <Chart W={340} LABEL={78} ROW={24} font={11.5} className="w-full max-w-[32rem] md:hidden" />
    </div>
  );
}
