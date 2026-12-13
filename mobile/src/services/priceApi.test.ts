import { fetchLatestMetalPrice } from "./priceApi";

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}
function response(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}
const validRow = {
  metal: "gold",
  ts: "2026-12-10T10:00:00Z",
  price_usd_oz: 4200,
};

async function testExponentialRetry() {
  let calls = 0;
  const delays: number[] = [];
  const fetchImpl = (async () => {
    calls++;
    return calls === 1
      ? response(503, {})
      : calls === 2
        ? response(429, {})
        : response(200, [validRow]);
  }) as typeof fetch;
  const row = await fetchLatestMetalPrice("gold", {
    supabaseUrl: "https://example.supabase.co",
    publishableKey: "public-test-key",
    fetchImpl,
    baseDelayMs: 100,
    sleep: async (ms) => {
      delays.push(ms);
    },
  });
  assert(
    row.price_usd_oz === 4200,
    "retry should return the valid latest price",
  );
  assert(
    calls === 3,
    "temporary HTTP errors should retry up to the configured limit",
  );
  assert(
    delays.length === 2 && delays[0] === 100 && delays[1] === 200,
    "retry delays should grow exponentially",
  );
}

async function testNonRetryableStatus() {
  let calls = 0;
  const fetchImpl = (async () => {
    calls++;
    return response(401, {});
  }) as typeof fetch;
  let rejected = false;
  try {
    await fetchLatestMetalPrice("gold", {
      supabaseUrl: "https://example.supabase.co",
      publishableKey: "public-test-key",
      fetchImpl,
      sleep: async () => {},
    });
  } catch {
    rejected = true;
  }
  assert(rejected, "authorization errors should be surfaced");
  assert(calls === 1, "authorization errors must not be retried");
}

async function testTimeout() {
  const fetchImpl = ((_input: RequestInfo | URL, init?: RequestInit) =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      const abort = () => {
        const error = new Error("aborted");
        error.name = "AbortError";
        reject(error);
      };
      if (signal?.aborted) abort();
      else signal?.addEventListener("abort", abort, { once: true });
    })) as typeof fetch;
  let message = "";
  try {
    await fetchLatestMetalPrice("gold", {
      supabaseUrl: "https://example.supabase.co",
      publishableKey: "public-test-key",
      fetchImpl,
      timeoutMs: 5,
      maxAttempts: 1,
      sleep: async () => {},
    });
  } catch (error) {
    message = error instanceof Error ? error.message : "";
  }
  assert(
    message.includes("انتهت مهلة الاتصال"),
    "timed out requests should produce a clear timeout error",
  );
}

async function run() {
  await testExponentialRetry();
  await testNonRetryableStatus();
  await testTimeout();
  console.log("Live price API retry and timeout tests passed");
}
void run().catch((error) => {
  console.error(error);
  throw error;
});
