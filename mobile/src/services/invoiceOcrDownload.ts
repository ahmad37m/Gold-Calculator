export type FetchLike = typeof fetch;

/** Fetches a model with a bounded timeout and retries, without AbortSignal.timeout(). */
export async function downloadArrayBuffer(
  url: string,
  fetcher: FetchLike = fetch,
  timeoutMs = 300_000,
  retries = 2,
): Promise<ArrayBuffer> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetcher(url, { signal: controller.signal });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} ${response.statusText}`);
      }
      return await response.arrayBuffer();
    } catch (error) {
      lastError = error;
      if (attempt < retries) {
        await new Promise((resolve) =>
          setTimeout(resolve, 500 * (attempt + 1)),
        );
      }
    } finally {
      clearTimeout(timeout);
    }
  }
  throw new Error(
    `تعذر تنزيل نموذج القراءة بعد ${retries + 1} محاولات: ${String(lastError)}`,
  );
}
