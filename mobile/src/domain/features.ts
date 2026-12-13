export type PriceAlert = {
  id: string;
  metal: "gold" | "silver";
  direction: "above" | "below";
  target: number; // SAR per gram (24k gold / 999 silver)
  enabled: boolean;
  triggeredAt?: string;
};

export const alertTriggered = (
  alert: PriceAlert,
  gold24: number | null,
  silver999: number | null,
): boolean => {
  if (!alert.enabled || alert.triggeredAt) return false;
  const price = alert.metal === "gold" ? gold24 : silver999;
  if (price === null || !(price > 0) || !(alert.target > 0)) return false;
  return alert.direction === "above"
    ? price >= alert.target
    : price <= alert.target;
};

export type SavingsPlan = {
  targetCost: number;
  remaining: number;
  monthlyNeeded: number;
  monthsNeeded: number;
};

export function savingsPlan(input: {
  weightGrams: number;
  pricePerGram: number;
  makingPerGram: number;
  vatPercent: number;
  saved: number;
  months: number;
  monthly: number;
}): SavingsPlan {
  const subtotal =
    Math.max(0, input.weightGrams) *
    (Math.max(0, input.pricePerGram) + Math.max(0, input.makingPerGram));
  const targetCost = subtotal * (1 + Math.max(0, input.vatPercent) / 100);
  const remaining = Math.max(0, targetCost - Math.max(0, input.saved));
  return {
    targetCost,
    remaining,
    monthlyNeeded: input.months > 0 ? remaining / input.months : remaining,
    monthsNeeded: input.monthly > 0 ? Math.ceil(remaining / input.monthly) : 0,
  };
}

export type ProfitLoss = {
  cost: number;
  value: number;
  diff: number;
  percent: number;
};

export function profitLoss(cost: number, value: number): ProfitLoss {
  const diff = value - cost;
  return {
    cost,
    value,
    diff,
    percent: cost > 0 ? (diff / cost) * 100 : 0,
  };
}

export const hijriDate = (date: Date): string => {
  try {
    return new Intl.DateTimeFormat("ar-SA-u-ca-islamic", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(date);
  } catch {
    return "";
  }
};

// One Hijri year is about 354 days; hawl completes then, reminder 30 days prior.
export const hawlDates = (startIso: string) => {
  const start = Date.parse(startIso);
  if (!Number.isFinite(start)) return null;
  const due = new Date(start + 354 * 86_400_000);
  const remind = new Date(due.getTime() - 30 * 86_400_000);
  return { due, remind };
};

export const chartHeights = (values: number[], maxHeight = 90): number[] => {
  const valid = values.filter((v) => Number.isFinite(v) && v > 0);
  if (!valid.length) return values.map(() => 2);
  const min = Math.min(...valid);
  const max = Math.max(...valid);
  const span = max - min || max * 0.01 || 1;
  return values.map((v) =>
    Number.isFinite(v) && v > 0
      ? Math.max(4, Math.round(((v - min) / span) * (maxHeight - 4)) + 4)
      : 2,
  );
};
