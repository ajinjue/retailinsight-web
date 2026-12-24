import type { SuggestedStep } from "@/lib/api/client";
import type { Choice, PrepareStep } from "@/lib/prepare-steps";

export const isMoneyStep = (operation: string) =>
  ["add_net_sales", "add_gross_margin", "add_unit_price", "add_value_bands"].includes(operation);

export function bandLimits(choice: Choice): number[] | null {
  const low = choice.low?.trim() ?? "";
  const high = choice.high?.trim() ?? "";
  if (!low || !high) return null;
  const values = [Number(low), Number(high)];
  return values.every(Number.isFinite) && values[0]! < values[1]! ? values : null;
}

/** API-provided ready choices are sent unchanged. Only own band limits are assembled here. */
export function moneyStep(s: SuggestedStep, choice: Choice): PrepareStep | null {
  switch (s.step.operation) {
    case "add_net_sales": {
      const step = s.choices?.find((c) => c.step.operation === "add_net_sales" && c.step.definition === choice.definition)?.step;
      return choice.definition && step?.operation === "add_net_sales" && step.definition ? step : null;
    }
    case "add_gross_margin":
      return choice.basis === "revenue"
        ? s.choices?.find((c) => c.step.operation === "add_gross_margin" && c.step.basis === "revenue")?.step ?? null
        : s.step;
    case "add_value_bands": {
      const limits = choice.bands === "own" ? bandLimits(choice) : null;
      return choice.bands === "own" && !limits ? null : { ...s.step, limits };
    }
    default: return s.step;
  }
}

export function chosenMoney(s: SuggestedStep, choice: Choice) {
  if (s.step.operation === "add_net_sales") {
    return s.choices?.find((c) => c.step.operation === "add_net_sales" && c.step.definition === choice.definition)?.money ?? null;
  }
  if (s.step.operation === "add_gross_margin" && choice.basis === "revenue") {
    return s.choices?.find((c) => c.step.operation === "add_gross_margin" && c.step.basis === "revenue")?.money ?? null;
  }
  return s.money ?? null;
}

/** A named prerequisite must be ticked, complete and unblocked in this same request. */
export function marginLocked(steps: SuggestedStep[], ticks: boolean[], choices: Choice[], index: number): boolean {
  const s = steps[index];
  if (!s || s.step.operation !== "add_gross_margin" || choices[index]?.basis === "revenue") return false;
  return (s.requires ?? []).some((requirement) => !steps.some((candidate, i) =>
    ticks[i] && !candidate.blocked && candidate.step.operation === requirement.operation &&
    (!requirement.column || ("column" in candidate.step && candidate.step.column === requirement.column)) &&
    moneyStep(candidate, choices[i] ?? { fill: 0, value: "", columns: null, order: null }) !== null,
  ));
}