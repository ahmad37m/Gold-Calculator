import { strict as assert } from "node:assert";
import { downloadArrayBuffer } from "./invoiceOcrDownload";
import { sha256Hex } from "./sha256";

async function run() {
  let attempts = 0;
  const fetcher: typeof fetch = async (_url, init) => {
    attempts++;
    assert.ok(init?.signal instanceof AbortSignal);
    if (attempts === 1) throw new Error("temporary network failure");
    return new Response(new Uint8Array([1, 2, 3]), { status: 200 });
  };
  const result = await downloadArrayBuffer(
    "https://example.invalid/model.ort",
    fetcher,
    1000,
    1,
  );
  assert.deepEqual(Array.from(new Uint8Array(result)), [1, 2, 3]);
  assert.equal(attempts, 2);
  console.log("OCR model download retry tests passed");
}

assert.equal(
  sha256Hex(new TextEncoder().encode("abc")),
  "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
);
assert.equal(
  sha256Hex(new Uint8Array()),
  "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
);
void run();
