import { describe, expect, it } from "vitest";
import { readNdjson } from "./ndjson";

/** Strumień, który oddaje tekst w podanych kawałkach – jak sieć, która tnie dane dowolnie. */
function streamOf(...pieces: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const piece of pieces) controller.enqueue(encoder.encode(piece));
      controller.close();
    },
  });
}

async function collect(stream: ReadableStream<Uint8Array>): Promise<unknown[]> {
  const items: unknown[] = [];
  for await (const item of readNdjson(stream)) items.push(item);
  return items;
}

describe("readNdjson", () => {
  it("reads one object per line", async () => {
    expect(await collect(streamOf('{"a":1}\n{"b":2}\n'))).toEqual([{ a: 1 }, { b: 2 }]);
  });

  it("joins lines split across network chunks, including Polish characters", async () => {
    const bytes = new TextEncoder().encode('{"text":"zażółć"}\n');
    const cut = 12; // w środku znaku „ż” zapisanego na 2 bajtach
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes.slice(0, cut));
        controller.enqueue(bytes.slice(cut));
        controller.close();
      },
    });
    expect(await collect(stream)).toEqual([{ text: "zażółć" }]);
  });

  it("accepts the last line without a trailing newline and skips empty lines", async () => {
    expect(await collect(streamOf('{"a":1}\n\n', '{"b":2}'))).toEqual([{ a: 1 }, { b: 2 }]);
  });

  it("throws on a line that is not JSON", async () => {
    await expect(collect(streamOf("to nie json\n"))).rejects.toThrow(SyntaxError);
  });
});
