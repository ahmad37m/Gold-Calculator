import { strict as assert } from 'node:assert';
import { downloadArrayBuffer } from './invoiceOcrDownload';

async function run() {
  let attempts = 0;
  const fetcher: typeof fetch = async (_url, init) => {
    attempts++;
    assert.ok(init?.signal instanceof AbortSignal);
    if (attempts === 1) throw new Error('temporary network failure');
    return new Response(new Uint8Array([1, 2, 3]), { status: 200 });
  };
  const result = await downloadArrayBuffer('https://example.invalid/model.ort', fetcher, 1000, 1);
  assert.deepEqual(Array.from(new Uint8Array(result)), [1, 2, 3]);
  assert.equal(attempts, 2);
  console.log('OCR model download retry tests passed');
}

void run();
