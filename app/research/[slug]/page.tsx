import type { Metadata } from "next";
import Moved, { movedMetadata } from "@/components/home/Moved";
import { studies } from "@/lib/studies";

// Every post lived at /research/<slug> until November 2026. Each old address keeps a page that forwards to
// /experiments/<slug>, #section included. The list is the addresses that existed then, so a post added
// later gets no /research twin.
const moved = [
  "8-elite-dimensity",
  "a100-quantization",
  "decode-stall",
  "dimensity-9300-snapdragon-8-gen-3",
  "kv-cache",
  "latency",
  "local-copilot",
  "m5-x2-elite",
  "mi300x-h200",
  "one-rtx-4090",
  "prefill-decode",
  "reruns",
  "rtn-gptq-awq",
  "trainium-inferentia",
  "window",
];

export const dynamicParams = false;

export function generateStaticParams() {
  return moved.map((slug) => ({ slug }));
}

const forward = (slug: string) => {
  const to = `/experiments/${slug}/`;
  return { to, title: studies.find((s) => s.href === to)!.title };
};

export async function generateMetadata({ params }: PageProps<"/research/[slug]">): Promise<Metadata> {
  const { to, title } = forward((await params).slug);
  return movedMetadata(to, title);
}

export default async function Forward({ params }: PageProps<"/research/[slug]">) {
  const { to, title } = forward((await params).slug);
  return <Moved to={to} title={title} />;
}
