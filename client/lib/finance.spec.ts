import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearData,
  loadData,
  parseBackup,
  restore,
  recover,
  saveEntry,
  setBudget,
  type Entry,
} from "./storage";
import { summarize } from "./finance";

const key = "notebook-expense-tracker-v1";
const jan = "2026-01";
const food: Entry = {
  id: "food",
  type: "expense",
  date: "2026-01-31",
  amount: 300,
  category: "Food",
  note: "",
  planned: false,
};
const bonus: Entry = {
  ...food,
  id: "bonus",
  type: "income",
  category: "Bonus",
  amount: 5000,
};
const budget = {
  type: "expense" as const,
  category: "Food",
  budgetAmount: 1250,
};
const legacy = {
  settings: { categories: ["Food", "Bonus"] },
  months: { [jan]: { month: jan, entries: [food, bonus] } },
};
beforeEach(() => {
  const db: Record<string, string> = {};
  vi.stubGlobal(
    "localStorage",
    Object.assign(db, {
      getItem: (k: string) => db[k] ?? null,
      setItem: (k: string, v: string) => {
        db[k] = v;
      },
      removeItem: (k: string) => {
        delete db[k];
      },
    }),
  );
});
describe("financial totals", () => {
  it("separates plans, manual limits and actuals", () => {
    const result = summarize(
      {
        month: jan,
        entries: [
          bonus,
          food,
          { ...food, id: "p", planned: true, amount: 1000 },
        ],
      },
      [budget],
    );
    expect(result.net.actual).toBe(4700);
    expect(result.income.actual).toBe(5000);
    expect(result.expense).toEqual({ actual: 300, planned: 1000 });
    expect(result.totalBudget).toBe(1250);
    expect(result.budgets).toContainEqual({ ...budget, actual: 300 });
  });
  it("splits mixed categories by type and sums in paise", () => {
    const result = summarize({
      month: jan,
      entries: [
        { ...bonus, category: "Food" },
        { ...food, amount: 0.1 },
        { ...food, id: "two", amount: 0.2 },
      ],
    });
    expect(result.budgets).toHaveLength(2);
    expect(result.expense.actual).toBe(0.3);
    expect(result.net.actual).toBe(4999.7);
  });
});
describe("entry dates and recurrence", () => {
  it("moves a record to a new month only once", () => {
    saveEntry(food);
    saveEntry({ ...food, date: "2026-02-01" }, true);
    expect(loadData().months[jan].entries).toHaveLength(0);
    expect(loadData().months["2026-02"].entries[0].id).toBe(food.id);
  });
  it("ignores a stale repeat count for actuals", () => {
    saveEntry(food, false, 3);
    expect(Object.keys(loadData().months)).toEqual([jan]);
  });
  it("preserves end-of-month dates and gives each plan a unique ID", () => {
    saveEntry({ ...food, planned: true }, false, 3);
    const rows = Object.values(loadData().months).flatMap((m) => m.entries);
    expect(rows.map((e) => e.date)).toEqual([
      "2026-01-31",
      "2026-02-28",
      "2026-03-31",
    ]);
    expect(new Set(rows.map((e) => e.id)).size).toBe(3);
  });
  it("rejects invalid series without a partial write", () => {
    expect(() => saveEntry({ ...food, planned: true }, false, 2.5)).toThrow();
    expect(localStorage.getItem(key)).toBeNull();
  });
});
describe("backup and recovery", () => {
  it("reads old entries and budget keys and restores the full export", () => {
    localStorage.setItem(key, JSON.stringify(legacy));
    localStorage.setItem(
      "budgets-" + jan,
      JSON.stringify([{ category: "Food", budgetAmount: 1250 }]),
    );
    const copy = JSON.stringify(loadData());
    clearData();
    restore(JSON.parse(copy));
    expect(loadData().budgets[jan]).toEqual([budget]);
    expect(loadData().months).toEqual(legacy.months);
  });
  it("repairs old misplaced entries using their calendar date", () => {
    const data = parseBackup({
      ...legacy,
      months: {
        [jan]: { month: jan, entries: [{ ...food, date: "2026-02-01" }] },
      },
    });
    expect(data.months["2026-02"].entries[0].id).toBe(food.id);
  });
  it.each([
    { months: {}, settings: {} },
    { ...legacy, version: 9 },
    ...[
      { ...food, date: "2026-02-30" },
      { ...food, amount: -100 },
      { ...food, amount: 0.001 },
      { ...food, type: "unknown" },
      food,
    ].map((e) => ({
      ...legacy,
      months: { [jan]: { month: jan, entries: [food, e] } },
    })),
  ])("leaves the notebook untouched on malformed import %#", (input) => {
    saveEntry(bonus);
    const before = localStorage.getItem(key);
    expect(() => restore(input)).toThrow();
    expect(localStorage.getItem(key)).toBe(before);
  });
  it("merges idempotently and keeps local conflicts", () => {
    saveEntry({ ...food, amount: 50 });
    setBudget(jan, budget);
    const incoming = parseBackup(legacy);
    incoming.budgets[jan] = [{ ...budget, budgetAmount: 99 }];
    restore(incoming, true);
    restore(incoming, true);
    const data = loadData();
    expect(data.months[jan].entries.map((e) => e.amount)).toEqual([50, 5000]);
    expect(data.budgets[jan]).toEqual([budget]);
  });
  it("recovers the previous notebook after replacement", () => {
    saveEntry(bonus);
    setBudget(jan, budget);
    const old = loadData();
    restore(legacy);
    expect(loadData().budgets).toEqual({});
    recover();
    expect(loadData()).toEqual(old);
  });
  it("aborts when the snapshot cannot be written", () => {
    saveEntry(bonus);
    vi.spyOn(localStorage, "setItem").mockImplementation(() => {
      throw Error("quota");
    });
    expect(() => restore(legacy)).toThrow();
    expect(loadData().months[jan].entries).toEqual([bonus]);
  });
  it("preserves the last recovery copy if the main write fails", () => {
    saveEntry(bonus);
    restore(legacy);
    const previous = localStorage.getItem(key + "-recovery");
    const write = localStorage.setItem;
    vi.spyOn(localStorage, "setItem").mockImplementation((k, v) => {
      if (k === key) throw Error("quota");
      write(k, v);
    });
    expect(() => restore(legacy)).toThrow();
    expect(localStorage.getItem(key + "-recovery")).toEqual(previous);
    expect(loadData().months).toEqual(legacy.months);
  });
  it("clears only notebook keys", () => {
    localStorage.setItem("other", "keep");
    restore(legacy);
    clearData();
    expect(localStorage.getItem("other")).toBe("keep");
    expect(loadData().months).toEqual({});
    expect(localStorage.getItem(key + "-recovery")).toBeNull();
  });
});
