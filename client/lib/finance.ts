import { paidIds } from "./storage";
import { getDaysInMonth, parseISO, format } from "date-fns";
import {
  getMonthKey,
  getMonth,
  type AppData,
  budgetKey,
  type Budget,
  type MonthData,
} from "./storage";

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

export function templateRows(summary: ReturnType<typeof summarize>): Budget[] {
  return summary.budgets
    .filter((b) => b.budgetAmount > 0)
    .map(({ category, type, budgetAmount }) => ({
      category,
      type,
      budgetAmount,
    }));
}

export function spending(limit: number, actual: number) {
  const remaining = difference(limit, actual);
  const percent = limit
    ? Math.floor((Math.round(actual * 100) * 100) / Math.round(limit * 100))
    : 0;
  const status = !limit
    ? "unbudgeted"
    : remaining < 0
      ? "over"
      : remaining === 0
        ? "full"
        : percent >= 80
          ? "near"
          : "ok";
  return { remaining, percent, status };
}

export function dashboard(data: AppData, month: string, now = new Date()) {
  const selected = getMonth(data, month);
  const totals = summarize(selected, data.budgets[month]);
  const { income, expense, net, budgets, totalBudget } = totals;
  const today = getMonthKey(now);
  const days =
    month < today
      ? 0
      : getDaysInMonth(parseISO(month + "-01")) -
        (month === today ? now.getDate() - 1 : 0);
  const left = difference(totalBudget, expense.actual);
  const daily =
    days && totalBudget
      ? Math.floor(Math.max(0, Math.round(left * 100)) / days) / 100
      : null;
  const over = budgets.filter(
    (b) =>
      b.type === "expense" && b.budgetAmount > 0 && b.actual > b.budgetAmount,
  );
  const unallocated = budgets
    .filter((b) => b.type === "expense" && !b.budgetAmount)
    .reduce((n, b) => sum(n, b.actual), 0);
  const initial = data.accounts.reduce((s, a) => sum(s, a.opening), 0);
  const opening = Object.values(data.months)
    .filter((m) => m.month < month)
    .reduce(
      (balance, m) =>
        m.entries.reduce(
          (n, e) =>
            e.planned ? n : sum(n, e.type === "income" ? e.amount : -e.amount),
          balance,
        ),
      initial,
    );
  const closing = sum(opening, net.actual);
  const savingsRate = income.actual ? (100 * net.actual) / income.actual : null;
  const todayDate = format(now, "yyyy-MM-dd");
  const paid = paidIds(data);
  const upcoming = selected.entries
    .filter(
      (e) =>
        e.type === "expense" &&
        e.planned &&
        !paid.has(e.id) &&
        e.date >= todayDate,
    )
    .sort((a, b) => a.date.localeCompare(b.date));
  return {
    totals,
    days,
    daily,
    over,
    unallocated,
    opening,
    closing,
    savingsRate,
    upcoming,
  };
}
