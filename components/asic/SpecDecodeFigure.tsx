import { specDecode } from "@/lib/neuron";

// One row per number of draft tokens a step, on one Trainium1: a bar for tokens
// per second, the speed-up over no draft, and the share of drafted tokens the 8B
// accepted. Plain HTML rows with one scale, so there is no second axis to misread
// and the figure reflows on a phone instead of panning.
const MAX = 90;
const base = specDecode[0];
const cols = "grid grid-cols-[3.25rem_minmax(0,1fr)_3.25rem_3.75rem] items-center gap-x-2 sm:grid-cols-[6rem_minmax(0,1fr)_4.5rem_5.5rem] sm:gap-x-4";

export default function SpecDecodeFigure() {
  return (
    <figure>
      <div role="table" aria-label="Speculative decoding on one Trainium1: tokens per second, speed-up and share of drafts accepted, by draft tokens per step">
        <div role="row" className={`${cols} border-b border-rule pb-2 text-xs leading-4 text-ink-soft`}>
          <span role="columnheader">Draft tokens a step</span>
          <span role="columnheader">Speed, tok/s</span>
          <span role="columnheader" className="text-right">
            Speed-up
          </span>
          <span role="columnheader" className="text-right">
            Accepted
          </span>
        </div>
        {specDecode.map((d) => (
          <div key={d.k} role="row" className={`${cols} py-1.5 text-sm tabular-nums`}>
            <span role="rowheader" className="text-ink-soft">
              {d.k === 0 ? "none" : d.k}
            </span>
            <span role="cell" className="relative block h-7 bg-plate">
              <span className="absolute inset-y-0 left-0 flex items-center justify-end rounded-r bg-ink pr-2 text-xs font-semibold text-white" style={{ width: `${(d.tok / MAX) * 100}%` }}>
                {d.tok.toFixed(1)}
              </span>
            </span>
            <span role="cell" className="text-right">
              {(d.tok / base.tok).toFixed(2)}×
            </span>
            <span role="cell" className="text-right text-blue">
              {d.agreement === null ? <span className="sr-only">no drafts</span> : `${d.agreement}%`}
            </span>
          </div>
        ))}
      </div>
      <figcaption className="mt-4 space-y-3 text-sm text-ink-soft">
        <p>
          This sweep checked only that reply lengths matched the 8B&apos;s own, and an earlier, separate run found identical output. Accepted is how often the draft guessed
          right, not a quality score. This ran on the Trainium1, not vLLM on the Inferentia2, so its speeds do not compare with the serving figure.
        </p>
      </figcaption>
    </figure>
  );
}
