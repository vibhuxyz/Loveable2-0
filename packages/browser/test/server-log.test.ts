import { describe, expect, it } from "bun:test";
import { redactSecrets } from "@repo/contracts";
import { collectServerLog } from "../src/server/server-log";

const SECRET = "mongodb://user:pa55word@cluster.example/app";

function streamOf(chunks: readonly string[]): { stream: ReadableStream<Uint8Array>; push(text: string): void; close(): void } {
  const encoder = new TextEncoder();
  const holder: { controller?: ReadableStreamDefaultController<Uint8Array> } = {};
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      holder.controller = controller;
      chunks.forEach((chunk) => controller.enqueue(encoder.encode(chunk)));
    },
  });
  return {
    stream,
    push: (text) => holder.controller?.enqueue(encoder.encode(text)),
    close: () => holder.controller?.close(),
  };
}

async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe("redactSecrets", () => {
  it("replaces every secret value and ignores values too short to be secrets", () => {
    expect(redactSecrets(`connect ${SECRET} failed; port 3000`, [SECRET, "3000"])).toBe("connect [redacted] failed; port 3000");
  });
});

describe("collectServerLog", () => {
  it("returns only what the server wrote after it was ready, with secrets redacted", async () => {
    const source = streamOf(["warming up\n"]);
    const log = collectServerLog(source.stream, { maxChars: 1_000, secrets: [SECRET] });
    await settle();
    log.markReady();
    source.push(` ⨯ Error: cannot connect to ${SECRET}\n    at connectDb (src/lib/mongoose.ts:13)\n`);
    await settle();
    expect(log.sinceReady()).toBe("⨯ Error: cannot connect to [redacted]\n    at connectDb (src/lib/mongoose.ts:13)");
    expect(log.tail()).toContain("warming up");
    source.close();
  });

  it("keeps a bounded tail and drops the cut first line so a half secret never leaks", async () => {
    const source = streamOf([`first ${SECRET}\n`, "second line\n", "third line\n"]);
    const log = collectServerLog(source.stream, { maxChars: 30, secrets: [SECRET] });
    await settle();
    const tail = log.tail();
    expect(tail.length).toBeLessThanOrEqual(30);
    expect(tail).not.toContain("pa55");
    expect(tail).toContain("third line");
    source.close();
  });
});
