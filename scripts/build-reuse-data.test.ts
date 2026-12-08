import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { render, sampleFrom, validate } from "./build-reuse-data.mjs";

const json = readFileSync("public/reuse/reuse-boundary.v1.json", "utf8");

describe("build-reuse-data", () => {
  it("regenerates lib/reuse-data.ts byte for byte from the committed JSON", () => {
    expect(render(json)).toBe(readFileSync("lib/reuse-data.ts", "utf8").replace(/\r\n/g, "\n"));
  });
  it("is deterministic", () => {
    expect(render(json)).toBe(render(json));
  });
  it("rejects another schema", () => {
    const doc = JSON.parse(json);
    doc.schema = "reuse-boundary.v2";
    expect(() => validate(doc)).toThrow(/schema/);
  });
  it("rejects a run missing a case", () => {
    const doc = JSON.parse(json);
    doc.runs[0].cases.pop();
    expect(() => validate(doc)).toThrow(/cases/);
  });
  it("keeps only the harness lines in the sample", () => {
    const log = readFileSync("public/reuse/pa3q/lc-Llama-3.2-1B-Instruct-Q4_0.log", "utf8");
    const sample = sampleFrom(log);
    expect(sample).toBe(readFileSync("public/reuse/sample.txt", "utf8"));
    const lines = sample.trimEnd().split("\n");
    expect(lines.length).toBe(65);
    expect(lines.every((l: string) => l.includes("ReuseBoundary: boundary "))).toBe(true);
  });
});
