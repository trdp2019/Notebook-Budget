import {
  accountOf,
  allEntries,
  changeNotebook,
  paidIds,
  type AppData,
  type Entry,
} from "./storage";
import { difference } from "./finance";

export function balance(data: AppData, id: string, through = "9999-12-31") {
  const account = data.accounts.find((a) => a.id === id);
  if (!account) throw Error("Unknown account");
  let value = account.opening;
  for (const e of allEntries(data)) {
    if (!e.planned && accountOf(e) === id && e.date <= through)
      value = difference(value, e.type === "income" ? -e.amount : e.amount);
  }
  for (const t of data.transfers) {
    if (t.date <= through && (t.from === id || t.to === id))
      value = difference(value, t.from === id ? t.amount : -t.amount);
  }
  return value;
}
export function reserved(data: AppData, id: string) {
  return data.goals
    .filter((g) => g.account === id)
    .reduce((sum, g) => difference(sum, -g.saved), 0);
}
export function adjustGoal(id: string, delta: number) {
  changeNotebook((data) => {
    const goal = data.goals.find((g) => g.id === id);
    if (!goal) throw Error("Goal no longer exists.");
    const available = difference(
      balance(data, goal.account),
      reserved(data, goal.account),
    );
    if (delta > 0 && delta > available)
      throw Error("Insufficient unreserved funds in this account.");
    if (delta < -goal.saved)
      throw Error("Cannot release more than the amount saved.");
    goal.saved = difference(goal.saved, -delta);
  });
}
export function settle(id: string, date: string) {
  changeNotebook((data) => {
    const plan = allEntries(data).find((e) => e.id === id && e.planned);
    if (!plan || paidIds(data).has(id))
      throw Error("Payment already recorded or plan unavailable.");
    const { series, frequency, ...base } = plan;
    const key = date.slice(0, 7);
    const m = (data.months[key] ??= { month: key, entries: [] });
    m.entries.push({
      ...base,
      id: crypto.randomUUID(),
      date,
      planned: false,
      paidFor: id,
    });
  });
}
export function updateSchedule(
  id: string,
  changes: Pick<Entry, "account" | "category" | "amount" | "note"> | null,
  future: boolean,
) {
  changeNotebook((data) => {
    const plan = allEntries(data).find((e) => e.id === id && e.planned);
    const paid = paidIds(data);
    if (!plan || paid.has(id)) throw Error("Plan unavailable or already paid.");
    for (const m of Object.values(data.months)) {
      m.entries = m.entries.flatMap((e) => {
        const matches =
          e.id === id ||
          (future &&
            plan.series &&
            plan.series === e.series &&
            e.date >= plan.date);
        if (!matches || paid.has(e.id)) return [e];
        return changes ? [{ ...e, ...changes }] : [];
      });
    }
  });
}
