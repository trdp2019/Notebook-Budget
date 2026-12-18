import { budgetKey, type Budget, type MonthData } from "./storage";

export const difference = (a: number, b: number) =>
  (Math.round(a * 100) - Math.round(b * 100)) / 100;
const sum = (a: number, b: number) => difference(a, -b);
export function summarize(month: MonthData, manual: Budget[] = []) {
  const totals = {
    income: { planned: 0, actual: 0 },
    expense: { planned: 0, actual: 0 },
  };
  const rows = new Map<string, Budget & { actual: number }>();
  for (const e of month.entries) {
    const key = budgetKey(e);
    const row = rows.get(key) ?? {
      category: e.category,
      type: e.type,
      budgetAmount: 0,
      actual: 0,
    };
    const field = e.planned ? "planned" : "actual";
    totals[e.type][field] = sum(totals[e.type][field], e.amount);
    if (e.planned) row.budgetAmount = sum(row.budgetAmount, e.amount);
    else row.actual = sum(row.actual, e.amount);
    rows.set(key, row);
  }
  for (const b of manual) {
    const key = budgetKey(b);
    rows.set(key, { ...b, actual: rows.get(key)?.actual ?? 0 });
  }
  const budgets = Array.from(rows.values());
  const totalBudget = budgets
    .filter((b) => b.type === "expense")
    .reduce((n, b) => sum(n, b.budgetAmount), 0);
  const net = {
    planned: difference(totals.income.planned, totals.expense.planned),
    actual: difference(totals.income.actual, totals.expense.actual),
  };
  return { ...totals, net, budgets, totalBudget };
}
export const monthTotals = (month: MonthData) => summarize(month);
