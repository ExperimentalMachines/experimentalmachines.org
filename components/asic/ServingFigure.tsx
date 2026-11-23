import { cost, serving, servingConditions, untestedGpu } from "@/lib/neuron";

// Left: output tok/s over concurrency on log-log axes, one Inferentia2
// against one MI300X and one H200. The band marks the concurrency all three
// measured. Right: dollars per million output tokens at matched concurrency
// and at each side's highest measured load. From md up the wide drawing shows,
// with a readout on hover; below md a 330-unit drawing fits the phone without
// panning, its axis caption set as text under it, and the numbers live in the
// "Every number" tables.
const INK = "var(--color-ink)";
const BLUE = "var(--color-blue)";
const SOFT = "var(--color-ink-soft)";
const RULE = "var(--color-rule)";

const fmt = (v: number) => v.toLocaleString("en-US", { maximumFractionDigits: 1 });
const times = (x: number) => `${x.toFixed(1)}×`;
const [inf2, mi300x, h200] = cost;

const axisNote = "Concurrent streams. Llama 3.1 8B Instruct, 16-bit (BF16), vLLM, 1k in / 1k out, total output tok/s.";

function Chart({ phone }: { phone: boolean }) {
  const [W, H, L, R, TOP, BOTTOM] = phone ? [330, 290, 46, 12, 44, 30] : [720, 380, 64, 24, 44, 56];
  const PW = W - L - R;
  const PH = H - TOP - BOTTOM;
  const xs = (c: number) => L + (Math.log2(c) / 8) * PW;
  const ys = (v: number) => TOP + PH - ((Math.log10(v) - 1) / (Math.log10(20000) - 1)) * PH;
  const path = (vals: (number | null)[]) =>
    vals
      .map((v, i) => (v === null ? null : `${xs(serving.concurrency[i]).toFixed(1)},${ys(v).toFixed(1)}`))
      .filter(Boolean)
      .map((p, i) => `${i ? "L" : "M"}${p}`)
      .join(" ");
  const step = xs(2) - xs(1);
  const tick = phone ? 11 : 12;
  const label = phone ? 12 : 13;
  // Legend entries: a short line and a name, laid left to right from the plot's left edge.
  const legend = [
    { name: "H200", stroke: INK, dash: undefined, w: phone ? 66 : 90 },
    { name: "MI300X", stroke: SOFT, dash: "5 4", w: phone ? 82 : 106 },
    { name: "Inferentia2", stroke: BLUE, dash: undefined, w: 0 },
  ];
  let lx = L;
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label="Output tokens per second over concurrency 1 to 256, log axes. Inferentia2 reaches 415.5 at concurrency 32, its ceiling. MI300X reaches 8,085 and H200 11,337 at concurrency 256."
      className={phone ? "mx-auto w-full max-w-md md:hidden" : "hidden w-full md:block"}
    >
      <rect x={L} y={TOP} width={PW} height={PH} fill="#ffffff" />
      <rect x={xs(1)} y={TOP} width={xs(32) - xs(1)} height={PH} fill={BLUE} opacity={0.05} />
      <text x={xs(1) + 6} y={TOP + 16} fontSize={tick} fill={SOFT}>
        measured on all three
      </text>
      {[10, 100, 1000, 10000].map((v) => (
        <g key={v} fontSize={tick}>
          <line x1={L} x2={L + PW} y1={ys(v)} y2={ys(v)} stroke={RULE} strokeDasharray="3 4" />
          <text x={L - 6} y={ys(v) + 4} textAnchor="end" fill={SOFT}>
            {v.toLocaleString()}
          </text>
        </g>
      ))}
      <text x={L - 6} y={TOP - 10} textAnchor="end" fontSize={tick} fill={SOFT}>
        tok/s
      </text>
      <g fontSize={label}>
        {legend.map((e) => {
          const x = lx;
          lx += e.w;
          return (
            <g key={e.name}>
              <line x1={x} x2={x + 18} y1={TOP - 14} y2={TOP - 14} stroke={e.stroke} strokeWidth={2.5} strokeDasharray={e.dash} />
              <text x={x + 23} y={TOP - 10} fill={INK}>
                {e.name}
              </text>
            </g>
          );
        })}
      </g>
      <path d={path(serving.h200)} fill="none" stroke={INK} strokeWidth={2.5} strokeLinejoin="round" />
      <path d={path(serving.mi300x)} fill="none" stroke={SOFT} strokeWidth={2.5} strokeDasharray="5 4" strokeLinejoin="round" />
      <path d={path(serving.inf2)} fill="none" stroke={BLUE} strokeWidth={2.5} strokeLinejoin="round" />
      {serving.concurrency.map((c, i) => {
        const right = i >= 5;
        const bx = right ? xs(c) - 10 - 196 : xs(c) + 10;
        const rows = [
          ["H200", serving.h200[i], INK],
          ["MI300X", serving.mi300x[i], SOFT],
          ["Inferentia2", serving.inf2[i], BLUE],
        ].filter((r) => r[1] !== null) as [string, number, string][];
        return (
          <g key={c} className="group" fontSize={label}>
            {!phone && <rect x={xs(c) - step / 2} y={TOP} width={step} height={PH} fill="transparent" />}
            {!phone && (
              <line x1={xs(c)} x2={xs(c)} y1={TOP} y2={TOP + PH} stroke={SOFT} strokeDasharray="3 4" className="pointer-events-none opacity-0 group-hover:opacity-100" />
            )}
            {rows.map((r) => (
              <circle key={r[0]} cx={xs(c)} cy={ys(r[1])} r={3.5} fill={r[2]} className={phone ? undefined : "group-hover:[r:6px]"} />
            ))}
            <text x={xs(c)} y={TOP + PH + 20} textAnchor="middle" fontSize={tick} fill={SOFT} className={phone ? undefined : "group-hover:font-semibold"}>
              {c}
            </text>
            {!phone && (
              <g className="pointer-events-none opacity-0 group-hover:opacity-100">
                <rect x={bx} y={TOP + PH - 24 - rows.length * 19 - 34} width={196} height={rows.length * 19 + 30} fill="#ffffff" stroke={RULE} rx={8} />
                <text x={bx + 10} y={TOP + PH - 24 - rows.length * 19 - 14} fill={SOFT}>
                  {c} concurrent {c === 1 ? "stream" : "streams"}
                </text>
                {rows.map((r, j) => (
                  <text key={r[0]} x={bx + 10} y={TOP + PH - 24 - rows.length * 19 + 5 + j * 19} fill={r[2]} fontWeight={600}>
                    {r[0]} {fmt(r[1])} tok/s
                  </text>
                ))}
              </g>
            )}
          </g>
        );
      })}
      {!phone && (
        <text x={L} y={H - 10} fontSize={13} fill={SOFT}>
          {axisNote}
        </text>
      )}
    </svg>
  );
}

const MAX = 0.68;

function CostBars() {
  return (
    <div className="text-sm">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-ink-soft">
        <span className="flex items-center gap-2">
          <span className="inline-block h-3 w-3 rounded-sm bg-ink" aria-hidden /> at 32 streams
        </span>
        <span className="flex items-center gap-2">
          <span className="inline-block h-3 w-3 rounded-sm border border-ink bg-white" aria-hidden /> at the highest load measured
        </span>
      </div>
      <div className="mt-4 space-y-4">
        {cost.map((d) => (
          <div key={d.device}>
            <div className="leading-tight">{d.device}</div>
            {[
              { kind: "matched", value: d.matched, tok: d.matchedTok, at: 32, solid: true },
              { kind: "best", value: d.best, tok: d.bestTok, at: d.bestAt, solid: false },
            ].map((b) => (
              <div key={b.kind} className="group relative mt-1 h-5 bg-plate">
                <span
                  role="img"
                  aria-label={`${d.device}: $${b.value.toFixed(3)} per million output tokens at ${b.at} streams`}
                  className={`absolute left-0 top-0 h-full rounded-r ${b.solid ? "bg-ink" : "border border-ink bg-white"}`}
                  style={{ width: `${(b.value / MAX) * 100}%` }}
                />
                <span className="absolute top-1/2 -translate-y-1/2 whitespace-nowrap px-2 text-xs font-semibold tabular-nums" style={{ left: `${(b.value / MAX) * 100}%` }}>
                  ${b.value.toFixed(3)}
                  {!b.solid && b.at !== 32 && <span className="font-normal text-ink-soft"> at {b.at}</span>}
                </span>
                <span className="pointer-events-none absolute right-0 top-1/2 z-10 hidden -translate-y-1/2 whitespace-nowrap rounded-md border border-rule bg-white px-2 py-1 text-xs shadow-sm opacity-0 transition-opacity group-hover:opacity-100 md:block">
                  {b.tok.toLocaleString()} tok/s at {b.at} streams, ${d.rate}/hr
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs leading-5 text-ink-soft">
        $ per 1M output tokens, hourly rate divided by tokens per hour, at on-demand list prices. Inferentia2&apos;s two bars match because 32 streams is as many as it was
        compiled for.
      </p>
    </div>
  );
}

export default function ServingFigure() {
  return (
    <figure>
      <div className="grid gap-10 xl:grid-cols-[1fr_18rem] xl:gap-14">
        <div>
          <Chart phone={false} />
          <Chart phone />
          <p className="mt-2 text-xs leading-5 text-ink-soft md:hidden">{axisNote}</p>
        </div>
        <CostBars />
      </div>
      <figcaption className="mt-6 space-y-3 text-sm text-ink-soft">
        <p>
          Per token, Inferentia2 cost {times(inf2.matched / mi300x.matched)} an MI300X and {times(inf2.matched / h200.matched)} an H200 at 32 streams. Its first-token wait
          was mostly time spent queued behind other requests.
        </p>
        <p>
          No GPU ran on AWS in either study, so the like-for-like rental, a {untestedGpu.instance} with one {untestedGpu.gpu} at ${untestedGpu.rate.toFixed(2)}/hr, is untested.
        </p>
        <table className="!mt-4 w-full border-collapse text-xs">
          <thead className="text-left">
            <tr className="border-b border-rule">
              <th className="py-1.5 pr-4 font-normal">What differs</th>
              <th className="py-1.5 pr-4 font-normal">Neuron study</th>
              <th className="py-1.5 font-normal">GPU study</th>
            </tr>
          </thead>
          <tbody>
            {servingConditions.map((r) => (
              <tr key={r[0]} className="border-b border-rule align-top">
                <td className="py-1.5 pr-4 text-ink">{r[0]}</td>
                <td className="py-1.5 pr-4">{r[1]}</td>
                <td className="py-1.5">{r[2]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </figcaption>
    </figure>
  );
}
