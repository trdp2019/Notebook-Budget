import { format, parseISO, subMonths } from "date-fns";
import { getMonth, accountOf, type AppData } from "./storage";
import { difference, summarize } from "./finance";
import { balance } from "./ledger";

export function trends(
  data: AppData,
  end: string,
  length: number,
  account = "",
) {
  const selected = data.accounts.filter((a) => !account || a.id === account);
  const anchor = parseISO(end + "-01");
  const months = Array.from({ length: length * 2 }, (_, i) => {
    const date = subMonths(anchor, length * 2 - i - 1);
    const month = format(date, "yyyy-MM");
    const entries = getMonth(data, month).entries.filter(
      (e) => !account || accountOf(e) === account,
    );
    const t = summarize({ month, entries }, account ? [] : data.budgets[month]);
    return {
      month,
      label: format(date, "MMM yy"),
      income: t.income.actual,
      spent: t.expense.actual,
      net: t.net.actual,
      planned: t.net.planned,
      budget: t.totalBudget,
      entries,
    };
  });
  const current = months.slice(length);
  const aggregate = (rows: typeof months) =>
    summarize({ month: end, entries: rows.flatMap((r) => r.entries) });
  const total = aggregate(current);
  const previous = aggregate(months.slice(0, length));
  const points = current.map(({ entries, ...row }) => ({
    ...row,
    balance: selected.reduce(
      (n, a) => difference(n, -balance(data, a.id, row.month + "-31")),
      0,
    ),
  }));
  const categories = total.budgets
    .filter((b) => b.type === "expense" && b.actual > 0)
    .sort((a, b) => b.actual - a.actual);
  const change = difference(total.expense.actual, previous.expense.actual);
  return { points, total, previous, categories, change };
}
