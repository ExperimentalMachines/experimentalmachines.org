import { qualityGate, serving, startup, sustained } from "@/lib/neuron";

// Three small panels: what compilation cost, whether the fine-tune learned,
// and whether the server held its throughput. Their titles are h4, under the figure's h3.
const MAX = 3100;
// The two starting losses are 2.1491 and 2.1481: they agree to two decimals, not three.
const spread = Math.abs(qualityGate[0].from - qualityGate[1].from);
const ceiling = serving.inf2.filter((v) => v !== null).length - 1;
const sec = (ms: number) => (ms / 1000).toFixed(2);

export default function FactsStrip() {
  return (
    <div className="grid gap-10 border-t border-rule pt-8 sm:grid-cols-3">
      <div>
        <h4 className="display text-lg">Boot to first token, Inferentia2</h4>
        <div className="mt-4 space-y-4 text-sm">
          {startup.map((s) => (
            <div key={s.label}>
              <div className="text-ink-soft">
                {s.label}, {(s.seconds / 60).toFixed(1)} min
              </div>
              <div className="relative mt-1 h-5 bg-plate">
                <span
                  role="img"
                  aria-label={`${s.label}: ${s.seconds.toLocaleString()} seconds, ${s.note}`}
                  className="absolute left-0 top-0 h-full rounded-r bg-ink"
                  style={{ width: `${(s.seconds / MAX) * 100}%` }}
                />
                <span className="absolute top-1/2 -translate-y-1/2 whitespace-nowrap px-2 text-xs font-semibold tabular-nums" style={{ left: `${(s.seconds / MAX) * 100}%` }}>
                  {s.seconds.toLocaleString()} s
                </span>
              </div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs leading-5 text-ink-soft">
          The fine-tune changed the weights, not the steps, so its boot compiled nothing new. No boot of the original weights with every step already compiled was timed, so
          the gap is not a saving the fine-tune made.
        </p>
      </div>
      <div>
        <h4 className="display text-lg">Held-out loss after the fine-tune</h4>
        <table className="mt-4 w-full border-collapse text-sm">
          <tbody>
            {qualityGate.map((q) => (
              <tr key={q.chip} className="border-b border-rule">
                <td className="py-2 pr-4">{q.chip}</td>
                <td className="py-2 text-right tabular-nums">
                  <span className="text-ink-soft">{q.from.toFixed(3)}</span> to <span className="font-semibold">{q.to.toFixed(3)}</span>
                  <span className="ml-2 text-xs text-ink-soft">({(q.to - q.from).toFixed(3)})</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-xs leading-5 text-ink-soft">
          Both chips were scored on the same examples, and their starting losses differ by only {spread.toFixed(3)}, so the two drops compare directly. It shows the model fit its training data&apos;s style, not that its answers
          got better: no quality benchmark was run.
        </p>
      </div>
      <div>
        <h4 className="display text-lg">30 minutes of steady load, Inferentia2</h4>
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
          <dt className="text-ink-soft">Speed kept, last round against first</dt>
          <dd className="text-right font-semibold tabular-nums">{sustained.retention}%</dd>
          <dt className="text-ink-soft">Speed, first to last</dt>
          <dd className="text-right tabular-nums">
            {sustained.first} to {sustained.last} tok/s
          </dd>
          <dt className="text-ink-soft">Slowest 1% of first-token waits, rounds 2 to 7 (round 1: {sec(sustained.ttftP99.first)} s)</dt>
          <dd className="text-right tabular-nums">
            {sec(sustained.ttftP99.min)} to {sec(sustained.ttftP99.max)} s
          </dd>
        </dl>
        <p className="mt-3 text-xs leading-5 text-ink-soft">
          Llama 3.1 8B Instruct as released, at {sustained.streams} of its {serving.concurrency[ceiling]} streams, seven rounds. A full load was not held
          for 30 minutes.
        </p>
      </div>
    </div>
  );
}
