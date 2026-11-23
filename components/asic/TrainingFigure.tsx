import { chips, endToEnd, fineTune, ladder, longerExamples, objectives, replication } from "@/lib/neuron";

// Left: steady-state tokens per second for the same LoRA fine-tune at three
// sequence lengths, one Trainium1 bar and one Trainium2 bar per length, all from
// one ladder, with what the whole job cost per million tokens under it. Right:
// what each training objective did on Trainium1. Plain HTML, so it reflows on a phone.
const MAX = 9000;
const tokens = fineTune.steps * fineTune.tokensPerStep;
const perMillion = (rate: number, tok: number) => (rate / (tok * 3600)) * 1e6;
const pct = (x: number) => `${(Math.abs(1 - x) * 100).toFixed(1).replace(/\.0$/, "")}%`;

function Bar({ chip, tok, seq, blue }: { chip: string; tok: number | null; seq: number; blue?: boolean }) {
  if (tok === null) {
    return (
      <div className="relative flex h-full w-11 flex-col justify-end sm:w-14">
        <div
          className="flex h-10 items-center justify-center rounded border border-dashed border-rule text-center text-[11px] leading-3 text-ink-soft"
          role="img"
          aria-label={`${chip}, ${seq.toLocaleString()} tokens: does not fit in device memory`}
        >
          does not fit
        </div>
      </div>
    );
  }
  return (
    <div className="relative flex h-full w-11 flex-col justify-end sm:w-14">
      <div className={`mb-1 text-center text-xs font-semibold tabular-nums ${blue ? "text-blue" : "text-ink"}`}>{Math.round(tok).toLocaleString()}</div>
      <div
        role="img"
        aria-label={`${chip}, ${seq.toLocaleString()} tokens: ${Math.round(tok).toLocaleString()} tokens per second`}
        className={`w-full rounded-t ${blue ? "bg-blue" : "bg-ink"}`}
        style={{ height: `${(tok / MAX) * 100}%` }}
      />
    </div>
  );
}

export default function TrainingFigure() {
  const { trn1, trn2 } = chips;
  const t1 = perMillion(trn1.rate, endToEnd.trn1);
  const t2 = perMillion(trn2.rate, endToEnd.trn2);
  const block = endToEnd.block / (tokens / 1e6);
  const spread = (replication.replacement - replication.original) / replication.original;
  return (
    <figure>
      <div className="grid gap-10 lg:grid-cols-[22rem_1fr] lg:gap-14">
        <div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-ink-soft">
            <span className="flex items-center gap-2">
              <span className="inline-block h-3 w-3 rounded-sm bg-ink" aria-hidden /> {trn1.name}, ${trn1.rate}/hr
            </span>
            <span className="flex items-center gap-2">
              <span className="inline-block h-3 w-3 rounded-sm bg-blue" aria-hidden /> {trn2.name}, ${trn2.rate}/hr
            </span>
          </div>
          <div className="mt-4 flex h-56 items-end justify-between border-b border-rule bg-plate px-4 pt-8">
            {ladder.map((row) => (
              <div key={row.seq} className="flex h-full items-end gap-1.5">
                <Bar chip={trn1.name} tok={row.trn1} seq={row.seq} />
                <Bar chip={trn2.name} tok={row.trn2} seq={row.seq} blue />
              </div>
            ))}
          </div>
          <div className="flex justify-between px-4 pt-2 text-xs text-ink-soft">
            {ladder.map((row) => (
              <span key={row.seq} className="w-[5.9rem] text-center sm:w-[7.4rem]">
                {row.seq.toLocaleString()} tokens
              </span>
            ))}
          </div>
          <p className="mt-3 text-xs leading-5 text-ink-soft">Steady-state tok/s, inside the timed training steps.</p>
          <div className="mt-5 border-t border-rule pt-4 text-sm">
            <p className="text-ink-soft">
              The whole fine-tune, {fineTune.steps} steps at 2,048 tokens, per million training tokens:
            </p>
            <dl className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 tabular-nums">
              <dt>{trn1.name}</dt>
              <dd className="text-right font-semibold">${t1.toFixed(3)}</dd>
              <dt>{trn2.name}, block fully used</dt>
              <dd className="text-right font-semibold">${t2.toFixed(3)}</dd>
              <dt>{trn2.name}, whole block charged to this job</dt>
              <dd className="text-right font-semibold">${block.toFixed(2)}</dd>
            </dl>
          </div>
        </div>
        <table className="w-full border-collapse self-start text-sm">
          <thead className="text-left text-ink-soft">
            <tr className="border-b border-rule">
              <th className="py-2 pr-4 font-normal">Objective, one {trn1.name}</th>
              <th className="py-2 pr-4 font-normal">Status</th>
              <th className="py-2 font-normal">Measured</th>
            </tr>
          </thead>
          <tbody>
            {objectives.map((o) => (
              <tr key={o.stage} className="border-b border-rule align-top">
                <td className="py-2.5 pr-4">
                  {o.stage}
                  <div className="text-xs text-ink-soft">{o.model}</div>
                </td>
                <td className={`py-2.5 pr-4 ${o.status === "works" ? "font-medium" : "text-ink-soft"}`}>{o.status}</td>
                <td className="py-2.5 text-ink-soft">{o.number}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <figcaption className="mt-6 space-y-3 text-sm text-ink-soft">
        <p>
          The study&apos;s explanation for the smaller gain at 2,048 tokens, that the shorter step leaves the bigger chip idle, was not profiled. Longer examples raised the steady
          rates but not the whole job&apos;s: {trn2.name}&apos;s full run at 8,192 tokens and {trn1.name}&apos;s at 4,096 finished no sooner than at 2,048{" "}
          ({pct(longerExamples.trn2At8192 / longerExamples.trn2At2048)} and {pct(longerExamples.trn1At4096Ratio)} slower, both inside the {(spread * 100).toFixed(1)}% noise),
          because well under half of each long job&apos;s time fell inside the timed steps.
        </p>
        <p>
          Two physical {trn2.name} chips ran the same fine-tune with identical final loss. The GPU study trained all 8B weights rather than a LoRA add-on, so its numbers are not
          placed beside these.
        </p>
      </figcaption>
    </figure>
  );
}
