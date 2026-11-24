import { Aligned, Lines, PairBars, Ranges } from "@/components/research/Compare";
import Go from "@/components/home/Go";
import { link } from "@/components/home/ui";
import Post, { Figure, Findings, More, Note, postMetadata, Row, Rows, Section, Table } from "@/components/research/Post";
import {
  rtxAgentLoad,
  rtxAgentWait,
  rtxCapacity,
  rtxDecode,
  rtxEnginePools,
  rtxEngines,
  rtxIdle,
  rtxLinks,
  rtxModelCache8,
  rtxModelKvKiB,
  rtxModelPools,
  rtxModels,
  rtxMtp,
  rtxOssEngines,
  rtxPi,
  rtxPools,
  rtxPrefill,
} from "@/lib/hardware-studies";

const href = "/experiments/one-rtx-4090/";

export const metadata = postMetadata(href);

const n = (x: number) => x.toLocaleString("en-US");
const users = rtxDecode.map((r) => r.users);
const lines = (cell: number) => rtxEngines.map((name, e) => ({ name, ys: rtxDecode.map((r) => r.cells[e][cell]) }));
const recommended = rtxEngines.length - 1;
const [ollama, llamacpp, sglang, vllmFp8, vllmInt4] = [0, 1, 2, 3, 4];

// The recommended setup as agents are added, and the loads the post names.
const at = (agents: number) => rtxCapacity.find((r) => r.agents === agents)!;
const [cap8, cap12, cap16] = [at(8), at(12), at(16)];

// The burst test: one user, and 16 users at once.
const [d1, d16] = [rtxDecode[0], rtxDecode.at(-1)!];

// Same host, host 1: the KV cache in 8 bits against 4 bits.
const [poolFp8, poolInt4] = [rtxPools[0], rtxPools[1]];

// Eight sessions at their longest, against each engine's pool.
const peakK = rtxAgentLoad.peakTokens / 1000;
const eightAtPeak = Math.round((8 * rtxAgentLoad.peakTokens) / 1e4) * 1e4;
const pool = (e: number) => n(rtxEnginePools[e]!);
const [pauseLow, pauseHigh] = rtxAgentLoad.pauseS;

// The two models ran with pools of 246,094 and 246,214 tokens: the same to the thousand.
const sharedPool = n(Math.round(rtxModelPools.qwen / 1000) * 1000);

const sglang8 = rtxAgentWait.find((g) => g.agents === 8)!.waits[sglang][0];
const mtpSession8 = rtxMtp.find((r) => r.label === "Session time, 8 agents")!;
const mtpDecode = rtxMtp.find((r) => r.label === "Decode, 1 user")!;

export default function OneRtx() {
  return (
    <Post
      href={href}
      sources={[
        { label: "The full report", href: rtxLinks.report },
        { label: "Every config, in tables", href: rtxLinks.findings },
        { label: "Raw results", href: rtxLinks.raw },
        { label: "Review notes", href: rtxLinks.review },
        { label: "The local Copilot study", href: "/experiments/local-copilot/" },
      ]}
    >
      <Section id="terms" title="Serving agents from one card">
        <Rows>
          <Row label="pi">
            A coding agent that runs in a terminal. Each turn, it sends the whole conversation so far, with its latest tool output, to a model server and waits for the reply.
          </Row>
          <Row label="Engine">
            The server program that runs the model. We tried four: Ollama, llama.cpp, SGLang and vLLM, on two rented machines with the same card, host 1 and host 2.
          </Row>
          <Row label="Tokens">
            The pieces of words a model reads and writes. Reading the prompt is prefill and writing the reply is decode. Speed is in tokens a second, tok/s.
          </Row>
          <Row label="Wait">
            The time from sending a turn to the first token of its reply. Half the waits were shorter than the median, and 9 in 10 shorter than the p90.
          </Row>
          <Row label="KV cache and pool">
            The KV cache is the memory a model keeps of each conversation. The engine sets aside part of the GPU for it, the pool, counted in tokens; pinned means we set its size
            directly. fp8 and int4 in a setup&apos;s name store the cache in 8 or 4 bits, and bf16 in 16. Every engine ran a 4-bit version of the model&apos;s weights.
          </Row>
          <Row label="Served from cache">
            When the start of a prompt is still in the pool from an earlier turn, that input is not read again. A miss means re-reading the whole conversation.
          </Row>
          <Row label="Recommended setup">vLLM with the KV cache in int4 and its pool pinned at 4.5 GiB, {pool(vllmInt4)} tokens.</Row>
          <Row label="Two tests">
            Simulated pi sessions, {rtxAgentLoad.turns} turns each, from {rtxCapacity[0].agents} to {cap16.agents} agents at once. And bursts of 1k-token prompts, each answered
            with 256 tokens, from {users[0]} to {users.at(-1)} users at once.
          </Row>
        </Rows>
      </Section>

      <Section id="findings" title="What we found">
        <Findings
          items={[
            {
              headline: "Eight agents fit on one card",
              line: `On simulated pi sessions, the recommended vLLM setup served ${cap8.agents} agents with a median wait of ${cap8.p50}\u00a0s and no errors, a comfortable load. At ${cap12.agents} the wait was ${cap12.p50}\u00a0s, still usable; at ${cap16.agents} it reached ${cap16.p50}\u00a0s, too slow to use.`,
            },
            {
              headline: "Keeping the cache in 4 bits made room for more agents",
              line: `On host 1, vLLM with its KV cache in 4 bits, and slightly more GPU memory, had a pool of ${n(poolInt4.pool)} tokens against ${n(poolFp8.pool)} in 8 bits, and waited ${poolInt4.at8.toFixed(1)}\u00a0s at 8 agents instead of ${poolFp8.at8}\u00a0s. At 12 agents, bigger pools waited less.`,
            },
            {
              headline: "vLLM held up best under load",
              line: `In a separate test of ${d16.users} users each sending a 1k-token prompt, vLLM wrote ${d16.cells[vllmFp8][1]} tok/s in total and began replies in about 2 s. The next best, llama.cpp, wrote ${d16.cells[llamacpp][1]} tok/s and took ${d16.cells[llamacpp][2]}\u00a0s to begin.`,
            },
            {
              headline: "Each other engine hit a limit of its own",
              line: `Ollama runs this model one request at a time: replies took ${Math.round(d16.cells[ollama][2])}\u00a0s to start at ${d16.users} users. SGLang reserves extra memory per request, capping it at 4 running: ${sglang8}\u00a0s waits at 8 agents. llama.cpp's shared pool overflowed, failing 8 of 54 requests.`,
            },
            {
              headline: "gpt-oss-20b was far quicker on the same card",
              line: `With the same pool of about ${sharedPool} tokens, gpt-oss-20b waited ${rtxModels[0].oss}\u00a0s per turn at 8 agents where Qwen3.8 waited ${rtxModels[0].qwen}\u00a0s. It reads 3.6B of its weights per token, Qwen3.8 all 27B, but the cause is not isolated, and quality was not compared.`,
            },
            {
              headline: "Speculative decoding helped one person chatting and hurt a team",
              line: `In speculative decoding, the model's multi-token prediction (MTP) head guesses 2 tokens and the model checks them at once. On vLLM it lifted one user's decode from ${mtpDecode.without} to ${mtpDecode.withMtp} tok/s, but shrank the pool, and 8 agents' sessions took ${mtpSession8.withMtp}\u00a0s, not ${mtpSession8.without}\u00a0s.`,
            },
          ]}
        />
      </Section>

      <Section id="results" title="The results">
        <Figure
          id="wait"
          title="By eight agents, the recommended vLLM setup waits least"
          lede={`Simulated pi sessions. At one agent every engine is close; up to 4 agents, SGLang had the shortest median wait.`}
          note={`Pools: llama.cpp ${pool(llamacpp)} tokens, SGLang about ${pool(sglang)}, vLLM fp8 ${pool(vllmFp8)} and vLLM int4 pinned ${pool(vllmInt4)}. Eight sessions at their longest, about ${peakK}k tokens each, need about ${n(eightAtPeak)}, so only the int4 pool could hold all of them. llama.cpp failed 8 of 54 requests at 8 agents: 5 rejected when its shared pool overflowed and 3 cut off mid-stream. Ollama's replies were shorter, so only its waits compare.`}
        >
          <Ranges
            solid="the median"
            faint="p90"
            groups={rtxAgentWait.map((g) => ({
              title: `${g.agents} ${g.agents === 1 ? "agent" : "agents"} at once`,
              rows: rtxEngines.map((label, e) => ({
                label,
                low: g.waits[e][0],
                high: g.waits[e][1],
                shown: `${g.waits[e][0]}\u00a0s, ${g.waits[e][1]}\u00a0s at p90`,
                on: e === recommended,
                note: g.agents === 8 && label === "llama.cpp" ? "with failures" : undefined,
              })),
            }))}
          />
        </Figure>

        <Figure
          id="throughput"
          title="vLLM's total output keeps rising with users; the others level off"
          lede={`A 1k prompt and 256 tokens out. The total also counts each reply's wait for its first token. Ollama writes each reply at ${Math.round(d1.cells[ollama][0])} tok/s but serves this model one request at a time, so its total stays flat at about ${d1.cells[ollama][1]}. SGLang stops rising once its 4 running slots are full.`}
        >
          <Lines
            series={lines(1)}
            x={users}
            step={100}
            unit="tok/s"
            xLabel="Users at once, on a log scale"
            summary="Total tokens per second as users rise from 1 to 16. At 16, vLLM fp8 reaches 368, vLLM int4 pinned 357, llama.cpp 141, SGLang 122 and Ollama 78."
          />
        </Figure>

        <Figure
          id="first-token"
          title="vLLM starts replies within about 2 s at 16 users; the others climb"
          lede="The same runs. Once each engine's slots are full, the rest wait in line for their first token."
        >
          <Lines
            series={lines(2)}
            x={users}
            step={10}
            digits={1}
            unit="seconds"
            xLabel="Users at once, on a log scale"
            summary="Seconds to first token as users rise from 1 to 16. At 16, Ollama takes 49.4, SGLang 26.1, llama.cpp 16.8, vLLM fp8 2.2 and vLLM int4 pinned 1.8."
          />
        </Figure>

        <Figure
          id="capacity"
          title="On the recommended setup, the wait more than triples from 8 agents to 16"
          lede="Simulated pi sessions, with no errors at any load."
          note="Past 8 agents vLLM made extra requests wait rather than fail them: up to 13 waited at once under 12 to 16 agents. A team whose agents are not all mid-turn at once should fit more, perhaps 10 to 15, which is a projection and not a measurement."
        >
          <Aligned
            label="Agents at once"
            head={["Wait per turn, median and p90", "tok/s per agent", "Input served from cache"]}
            rows={rtxCapacity.map((r) => ({
              label: `${r.agents} ${r.agents === 1 ? "agent" : "agents"}`,
              on: r.agents === 8,
              cells: [
                { value: r.p90, low: r.p50, shown: `${r.p50}\u00a0s, ${r.p90}\u00a0s` },
                { value: r.perUser, shown: String(r.perUser) },
                { value: r.cached, shown: `${r.cached}%` },
              ],
            }))}
          />
        </Figure>

        <Figure
          id="pool"
          title="Among the int4 pools, size showed at twelve agents"
          lede="On this agent workload, the three int4 pools waited the same at 8 agents."
          note="0.95 and 0.97 are the share of GPU memory vLLM was given. A likely reason for the shorter waits, not isolated: each cache miss means re-reading about 12k tokens. We still recommend the pinned pool. At 0.97, vLLM sizes the pool from a profiling run, which measured 2.7 GiB of activations on host 1 and 0.5 GiB on host 2 with the same flags, and fp8 KV at 0.97 on host 2 ran out of memory at 4 requests at once. Pinning 4.5 GiB leaves about 1 GB spare."
        >
          <Aligned
            label="vLLM setup"
            head={["Pool, tokens", "Wait at 8 agents", "Wait at 12, median and p90", "From cache at 12"]}
            rows={rtxPools.map((r) => ({
              label: r.name,
              on: r.name.includes("pinned"),
              cells: [
                { value: r.pool, shown: n(r.pool) },
                { value: r.at8, shown: `${r.at8.toFixed(1)}\u00a0s` },
                r.at12 ? { value: r.at12[1], low: r.at12[0], shown: `${r.at12[0]}\u00a0s, ${r.at12[1]}\u00a0s` } : null,
                r.cached12 === null ? null : { value: r.cached12, shown: `${r.cached12}%` },
              ],
            }))}
          />
        </Figure>

        <Figure
          id="models"
          title="gpt-oss-20b against Qwen3.8-27B on the same card"
          lede={`Both on vLLM with the same pool, about ${sharedPool} tokens: 4.5 GiB at int4 for Qwen3.8 and 6 GiB at bf16 for gpt-oss-20b, which stores ${rtxModelKvKiB.oss} KiB per token against Qwen3.8's ${rtxModelKvKiB.qwen} KiB. Each row has its own scale. Replies and cache hits also differed (${rtxModelCache8.oss}% of input from cache at 8 agents against ${rtxModelCache8.qwen}%).`}
          note="gpt-oss-20b's agent replies stopped naturally at 64 to 74 tokens instead of a forced 150, so compare turn waits, not session times."
        >
          <PairBars
            a="Qwen3.8-27B"
            b="gpt-oss-20b"
            shortA="Qwen3.8"
            shortB="gpt-oss"
            rows={rtxModels.map((r) => ({
              label: r.label,
              detail: r.detail,
              a: { value: r.qwen, shown: `${n(r.qwen)}${r.unit ? ` ${r.unit}` : ""}` },
              b: { value: r.oss, shown: `${n(r.oss)}${r.unit ? ` ${r.unit}` : ""}` },
            }))}
          />
        </Figure>

        <Figure
          id="mtp"
          title="Speculative decoding speeds one chat and slows a team"
          lede={`vLLM's speculative decoding against the same setup without it: int4 KV at 0.97 on host 1, not the recommended setup. MTP shrank the cache pool from ${n(poolInt4.pool)} tokens to 108,814, and at 8 agents no input was served from cache, likely part of the slowdown, not isolated.`}
        >
          <PairBars
            a="Without MTP"
            b="With MTP"
            shortA="Without"
            shortB="With"
            rows={rtxMtp.map((r) => ({
              label: r.label,
              detail: r.detail,
              a: { value: r.without, shown: `${r.without}${r.unit}` },
              b: { value: r.withMtp, shown: `${r.withMtp}${r.unit}` },
            }))}
          />
        </Figure>

        <More id="numbers" title="Every number" summary="Prefill, decode under load, gpt-oss-20b on every engine, how long context stays cached, and the real pi runs">
          <div>
            <Table
              label="Prefill of one request"
              head={["Prefill of one request, tok/s", ...rtxEngines]}
              right={[1, 2, 3, 4, 5]}
              min="40rem"
              rows={rtxPrefill.map((r) => [r.prompt, ...r.rates.map((v, i) => (r.prompt === "32k" && i === 0 ? `${n(v)}, see below` : n(v)))])}
            />
            <Note>
              Ollama&apos;s context was 32,768 tokens. Of its three 32k prompts, the one over that limit, 35.2k, was silently cut to 16,386 tokens. int4 KV is slower on long cold
              prompts: on host 2, a 32k prompt took 18.4 s to first token with int4 KV and 15.1 s with fp8 KV.
            </Note>
          </div>
          <Table
            label="Decode under load"
            head={["Decode at once: per user, total, first token", ...rtxEngines]}
            min="56rem"
            rows={rtxDecode.map((r) => [r.users, ...r.cells.map(([u, total, first]) => `${u}, ${total}, ${first}\u00a0s`)])}
          />
          <div>
            <Table label="gpt-oss-20b on all four engines" head={["gpt-oss-20b", "vLLM", "llama.cpp", "Ollama", "SGLang"]} min="48rem" rows={rtxOssEngines} />
            <Note>
              All on host 2 with their own setups: vLLM 0.30.0 with bf16 KV pinned at 6 GiB, llama.cpp b11118 with ggml-org&apos;s MXFP4 GGUF, 8 slots and a 128k shared pool,
              Ollama 0.34.4 with 4 parallel requests, and SGLang 0.5.20 with bf16 KV and 16 running. Ollama&apos;s 34.1k prompt was silently cut to 16,386 tokens, so its 32k
              prefill is not of an intact prompt.
            </Note>
          </div>
          <div>
            <Table label="How long context stays cached" head={["Idle gap", "Quiet server", "4 other agents", "8 other agents"]} right={[1, 2, 3]} rows={rtxIdle} />
            <Note>
              Share of a context of about 12k tokens still cached after each gap, each gap with its own context. After an eviction, that turn took 5.7 to 21 s to start. Only one
              pool size was tested. &quot;not run&quot; means that gap was not tested, and &quot;invalid&quot; means its setup request failed.
            </Note>
          </div>
          <div>
            <Table label="Real pi agents" head={["Server", "pi thinking", "Agents at once", "Passed", "Wall time"]} right={[3, 4]} min="38rem" rows={rtxPi} />
            <Note>34 of 34 runs passed, and no agent edited the test files. Tasks were on small repositories with failing tests.</Note>
          </div>
        </More>
      </Section>

      <Section id="method" title="How we ran it">
        <Rows>
          <Row label="Question">Can one rented RTX 4090 serve Qwen3.8-27B to a team using the pi coding agent, and with which engine and quantization?</Row>
          <Row label="Machine">
            One RTX 4090, 24,564 MiB, Ryzen 9 7950X, 61 GB, on RunPod EU-RO-1, on two hosts with the same volume: host 1 on 23 September 2026 and host 2 on 24 September.
          </Row>
          <Row label="Engines">
            Ollama 0.34.3 with its Q4_K_M build and speculative decoding on by default; it ran this model one request at a time whatever its parallel setting. llama.cpp b11118
            with UD-Q4_K_XL, 8 slots and a 64k shared pool. SGLang 0.5.19 with INT4, fp8 KV and 4 running requests. vLLM 0.30.0 with
            INT4, fp8 KV and an {n(poolFp8.pool)}-token pool.
          </Row>
          <Row label="Load">
            A load generator on the pod, so no network is in the numbers, with real Python source, unique per request. The agent scenario uses pi&apos;s real system prompt and 4
            tools, for {rtxAgentLoad.turns} turns of about {rtxAgentLoad.newTokens / 1000}k new tokens in and {rtxAgentLoad.outTokens} out, growing to about {peakK}k tokens.
            Between turns each simulated agent paused only {pauseLow} to {pauseHigh}&nbsp;s, so every agent was busy nearly all the time.
          </Row>
          <Row label="Real agents">Real pi agents on a Mac, up to 8 at once.</Row>
          <Row label="The setup we recommend">
            vLLM 0.30.0, RedHatAI&apos;s INT4 weights at 16.59 GiB on the GPU, vision tower off, int4 KV pinned at 4.5 GiB, recurrent state in fp16, prefix caching on and
            speculative decoding off.
          </Row>
          <Row label="Review">
            Codex reviewed the method and report over 11 rounds. The notes are in the{" "}
            <Go href={rtxLinks.review} className={link}>
              repository
            </Go>
            .
          </Row>
        </Rows>
      </Section>

      <Section id="limits" title="Limits">
        <Rows>
          <Row label="Two hosts">
            The recommended setup and vLLM fp8 ran on different hosts, and fp8 KV prefilled 17 to 18% slower on host 2 than host 1, with no explanation found. Do not read small
            differences between setups as real.
          </Row>
          <Row label="Not one file">The engines ran different quantizations of the model, and output quality was not measured on our own tasks.</Row>
          <Row label="Small tasks">The real pi runs had 4 to 15 tool calls, so they show tool calls and concurrency work, not quality on real work.</Row>
          <Row label="Longer sessions">
            Real pi sessions went no longer than about 12.6k tokens. Sessions near 30k should lower the ceiling to about 4 to 5 agents, which is a projection and not a measurement.
          </Row>
          <Row label="No fairness">vLLM serves first come, first served. One user running 8 agents slowed everyone else, and the light users were not protected.</Row>
          <Row label="One architecture">
            Which engine wins depends on the model&apos;s architecture and weight format. On gpt-oss-20b, llama.cpp had the fastest single stream. Test a new model before choosing.
          </Row>
          <Row label="Versions">Engines change quickly, and these are the versions of September 2026.</Row>
        </Rows>
      </Section>
    </Post>
  );
}
