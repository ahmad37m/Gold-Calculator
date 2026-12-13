import { useEffect, useState } from "react";
import {
  fetchLiveMetalPrices,
  loadCachedMetalPrices,
  type LiveMetalPrices,
} from "../services/prices";

export function useLivePrices() {
  const [data, setData] = useState<LiveMetalPrices>({
    gold24: null,
    silver999: null,
    gold: {},
    silver: {},
    goldUpdatedAt: null,
    silverUpdatedAt: null,
    updatedAt: null,
    goldStale: false,
    silverStale: false,
    loading: true,
    error: null,
  });
  useEffect(() => {
    let active = true,
      inFlight = false,
      timer: ReturnType<typeof setInterval> | undefined;
    const load = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const result = await fetchLiveMetalPrices();
        if (active) setData({ ...result, loading: false });
      } catch (e) {
        if (active)
          setData((prev) => ({
            ...prev,
            loading: false,
            error:
              e instanceof Error ? e.message : "تعذر الاتصال بمصدر الأسعار",
          }));
      } finally {
        inFlight = false;
      }
    };
    const initialize = async () => {
      try {
        const cached = await loadCachedMetalPrices();
        if (active) setData({ ...cached, loading: true });
      } catch {
        /* Live request can still proceed without a cache. */
      }
      if (active) {
        await load();
        if (active)
          timer = setInterval(() => {
            void load();
          }, 300000);
      }
    };
    void initialize();
    return () => {
      active = false;
      if (timer) clearInterval(timer);
    };
  }, []);
  return data;
}
