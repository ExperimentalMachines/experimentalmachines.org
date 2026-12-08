import { describe, expect, it } from "vitest";
import { reuseRuns } from "@/lib/reuse-data";
import { bothCold, ms, pathLabel, replyDiffers, sameReplyLine, span, verdict, type CaseSummary, type RunInfo } from "@/lib/reuse-parse";

const llama: RunInfo = { runtime: "llama.cpp", model: "Llama-3.2-1B-Instruct-Q4_0.gguf", counts: "runtime positions" };
const hybrid: RunInfo = { runtime: "llama.cpp", model: "LFM2.5-1.2B-Instruct-QAD-Q4_0.gguf", counts: "runtime positions" };
const et: RunInfo = { runtime: "executorch", model: "LFM2.5-1.2B-Instruct-8da4w-gptq-4k.pte", counts: "engine estimate" };
const unknown: RunInfo = { runtime: "llama.cpp", model: "Qwen3-1.7B-Q4_0.gguf", counts: "runtime positions" };

const summary = (c: Partial<CaseSummary>): CaseSummary => ({ case: "end", n: 4, kept: [942], resetKept: [0], sameReply: 4, ...c });

describe("verdict", () => {
  it("says read all again when every pair kept 0", () => {
    expect(verdict(summary({ case: "budget", kept: [0] }), llama)).toBe("read all again");
  });
  it("says kept when every pair kept something, outside the edit case", () => {
    expect(verdict(summary({ case: "cancel", kept: [933] }), llama)).toBe("kept");
  });
  it("says mixed when some pairs kept and some did not", () => {
    expect(verdict(summary({ kept: [0, 942] }), llama)).toBe("mixed");
  });
  it("claims the edit position only on full-attention llama.cpp with runtime positions", () => {
    expect(verdict(summary({ case: "edit", kept: [467] }), llama)).toBe("kept to the edit: 467 tokens");
  });
  it("does not claim the edit position for a hybrid model", () => {
    expect(verdict(summary({ case: "edit", kept: [300] }), hybrid)).toBe("kept: 300 tokens");
  });
  it("does not claim the edit position for ExecuTorch estimates", () => {
    expect(verdict(summary({ case: "edit", kept: [300] }), et)).toBe("kept: 300 tokens");
  });
  it("does not claim the edit position for a model it has no architecture for", () => {
    expect(verdict(summary({ case: "edit", kept: [300] }), unknown)).toBe("kept: 300 tokens");
  });
  it("shows a range when the edit pairs disagree", () => {
    expect(verdict(summary({ case: "edit", kept: [460, 1467] }), llama)).toBe("kept to the edit: 460 to 1,467 tokens");
  });
  it("gives no verdict without eligible pairs", () => {
    expect(verdict(summary({ n: 0, kept: [] }), llama)).toBe("no eligible pairs");
  });
});

describe("same reply line", () => {
  it("notes when both arms read from scratch", () => {
    const c = summary({ case: "cancel", kept: [0], resetKept: [0] });
    expect(bothCold(c)).toBe(true);
    expect(sameReplyLine(c)).toBe("same reply as reset: 4 of 4 (both read from scratch)");
  });
  it("has no note when the case arm kept something", () => {
    expect(sameReplyLine(summary({ case: "edit", kept: [467], sameReply: 4 }))).toBe("same reply as reset: 4 of 4");
  });
  it("has no note when only some pairs kept nothing", () => {
    expect(bothCold(summary({ kept: [0, 12], resetKept: [0] }))).toBe(false);
  });
});

describe("ms", () => {
  it("rounds a half to the even neighbour, as the README's Python does", () => {
    expect(ms(3174.5)).toBe("3,174 ms");
    expect(ms(3310.5)).toBe("3,310 ms");
    expect(ms(103.5)).toBe("104 ms");
    expect(ms(2200.4)).toBe("2,200 ms");
    expect(ms(2200.6)).toBe("2,201 ms");
    expect(ms(null)).toBe("none");
  });
});

describe("labels", () => {
  it("formats spans", () => {
    expect(span([28])).toBe("28");
    expect(span([930, 942])).toBe("930 to 942");
  });
  it("names the three paths", () => {
    expect(pathLabel(et)).toEqual({ title: "ExecuTorch, LFM2.5 1.2B", note: "engine estimate" });
    expect(pathLabel(llama)).toEqual({ title: "llama.cpp, Llama 3.2 1B", note: "full attention, runtime positions" });
    expect(pathLabel(hybrid)).toEqual({ title: "llama.cpp, LFM2.5 1.2B", note: "hybrid, runtime positions" });
  });
});

// The 12 reference cells, as the results README states them (openweights 81734dee,
// "Replies the same as the reset arm's" table, and slide 12). A change in the data or the
// wording that moves any cell fails here.
describe("reference table", () => {
  const expected: Record<string, Record<string, [string, string]>> = {
    "LFM2.5-1.2B-Instruct-8da4w-gptq-4k.pte": {
      end: ["kept", "same reply as reset: 0 of 4"],
      budget: ["read all again", "same reply as reset: 4 of 4 (both read from scratch)"],
      cancel: ["read all again", "same reply as reset: 4 of 4 (both read from scratch)"],
      edit: ["read all again", "same reply as reset: 4 of 4 (both read from scratch)"],
    },
    "Llama-3.2-1B-Instruct-Q4_0.gguf": {
      end: ["kept", "same reply as reset: 4 of 4"],
      budget: ["kept", "same reply as reset: 0 of 4"],
      cancel: ["kept", "same reply as reset: 4 of 4"],
      edit: ["kept to the edit: 467 tokens", "same reply as reset: 4 of 4"],
    },
    "LFM2.5-1.2B-Instruct-QAD-Q4_0.gguf": {
      end: ["kept", "same reply as reset: 4 of 4"],
      budget: ["kept", "same reply as reset: 0 of 4"],
      cancel: ["read all again", "same reply as reset: 4 of 4 (both read from scratch)"],
      edit: ["read all again", "same reply as reset: 4 of 4 (both read from scratch)"],
    },
  };
  it("has the three reference runs", () => {
    expect(reuseRuns.map((r) => r.model).sort()).toEqual(Object.keys(expected).sort());
  });
  for (const [model, cases] of Object.entries(expected)) {
    for (const [name, [words, reply]] of Object.entries(cases)) {
      it(`${model} ${name}`, () => {
        const run = reuseRuns.find((r) => r.model === model)!;
        const c = run.cases.find((x) => x.case === name)!;
        expect(verdict(c, run)).toBe(words);
        expect(sameReplyLine(c)).toBe(reply);
      });
    }
  }
});

// Read, kept and prefill for the 12 cells as the results README's "Tokens the second turn
// read, medians of 4" table states them (openweights 81734dee, lines 41-44): [read, kept,
// prefill, reset prefill]. The README gives the reset prefill only for the normal end.
describe("reference numbers", () => {
  const readme: Record<string, Record<string, [string, string, string, string | null]>> = {
    "LFM2.5-1.2B-Instruct-8da4w-gptq-4k.pte": {
      end: ["28", "981", "104 ms", "3,174 ms"],
      budget: ["938", "0", "3,076 ms", null],
      cancel: ["934", "0", "2,884 ms", null],
      edit: ["969", "0", "3,752 ms", null],
    },
    "Llama-3.2-1B-Instruct-Q4_0.gguf": {
      end: ["28", "942", "190 ms", "3,982 ms"],
      budget: ["28", "938", "170 ms", null],
      cancel: ["29", "933", "210 ms", null],
      edit: ["503", "467", "2,200 ms", null],
    },
    "LFM2.5-1.2B-Instruct-QAD-Q4_0.gguf": {
      end: ["28", "990", "155 ms", "3,310 ms"],
      budget: ["28", "913", "151 ms", null],
      cancel: ["937", "0", "2,947 ms", null],
      edit: ["1,018", "0", "3,103 ms", null],
    },
  };
  for (const [model, cases] of Object.entries(readme)) {
    for (const [name, [read, kept, prefill, reset]] of Object.entries(cases)) {
      it(`${model} ${name}`, () => {
        const c = reuseRuns.find((r) => r.model === model)!.cases.find((x) => x.case === name)!;
        expect(span(c.read)).toBe(read);
        expect(span(c.kept)).toBe(kept);
        expect(ms(c.prefill)).toBe(prefill);
        if (reset) expect(ms(c.resetPrefill)).toBe(reset);
      });
    }
  }
});

// The same-reply line stands out (ink, bold) where reuse changed the reply: the case arm kept
// tokens in every pair and fewer than all replies matched the reset arm's. In the reference
// data that is exactly the three cells the results README bolds as "0 of 4".
describe("reply differs emphasis", () => {
  const emphasised = [
    "LFM2.5-1.2B-Instruct-8da4w-gptq-4k.pte end",
    "Llama-3.2-1B-Instruct-Q4_0.gguf budget",
    "LFM2.5-1.2B-Instruct-QAD-Q4_0.gguf budget",
  ];
  it("marks exactly the README's three bold cells", () => {
    const marked = reuseRuns.flatMap((r) => r.cases.filter((c) => replyDiffers(c)).map((c) => `${r.model} ${c.case}`));
    expect(marked.sort()).toEqual([...emphasised].sort());
  });
  it("does not mark a mismatch where the case arm kept nothing", () => {
    expect(replyDiffers(summary({ kept: [0], sameReply: 2 }))).toBe(false);
  });
  it("does not mark a mismatch where only some pairs kept tokens", () => {
    expect(replyDiffers(summary({ kept: [0, 942], sameReply: 2 }))).toBe(false);
  });
  it("marks a partial mismatch where every pair kept tokens", () => {
    expect(replyDiffers(summary({ kept: [942], sameReply: 3 }))).toBe(true);
  });
  it("does not change the words", () => {
    expect(sameReplyLine(summary({ kept: [942], sameReply: 0 }))).toBe("same reply as reset: 0 of 4");
  });
});
