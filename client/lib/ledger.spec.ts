import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  allEntries,
  changeNotebook,
  loadData,
  restore,
  saveEntry,
  removeEntry,
  clearData,
  parseBackup,
  type Entry,
} from "./storage";
import {
  balance,
  adjustGoal,
  reserved,
  settle,
  updateSchedule,
} from "./ledger";
import { dashboard } from "./finance";
import { trends } from "./trends";
import { filterEntries, defaults } from "./transactions";
const rent: Entry = {
  id: "p",
  type: "expense",
  amount: 75.25,
  category: "Rent",
  date: "2024-01-31",
  planned: true,
  note: "rent",
  account: "bank",
};
const transfer = {
  id: "t",
  date: "2024-02-01",
  from: "bank",
  to: "main",
  amount: 120.5,
  note: "ATM",
};
beforeEach(() => {
  const db = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    setItem: (k: string, v: string) => db.set(k, v),
    getItem: (k: string) => db.get(k) ?? null,
    removeItem: (k: string) => db.delete(k),
  });
  changeNotebook((d) => {
    d.accounts.push({ id: "bank", opening: 1000, name: "Bank" });
  });
});
describe("accounts and goals", () => {
  it("records one balanced transfer without treating it as cash flow", () => {
    changeNotebook((d) => d.transfers.push(transfer));
    const d = loadData();
    expect(balance(d, "bank", "2024-01-31")).toBe(1000);
    expect(balance(d, "bank")).toBe(879.5);
    expect(balance(d, "main")).toBe(120.5);
    expect(dashboard(d, "2024-02")).toMatchObject({
      opening: 1000,
      closing: 1000,
      totals: { net: { actual: 0 }, expense: { actual: 0 } },
    });
    expect(trends(d, "2024-02", 3, "bank").points[2]).toMatchObject({
      balance: 879.5,
      spent: 0,
    });
  });
  it.each([
    { to: "bank" },
    { amount: 0 },
    { from: "unknown" },
    { amount: 1.001 },
    { date: "2024-02-30" },
  ])("rejects invalid transfer %# atomically", (patch) => {
    expect(() =>
      changeNotebook((d) => d.transfers.push({ ...transfer, ...patch })),
    ).toThrow();
    expect(loadData().transfers).toHaveLength(0);
  });
  it("reserves only available funds and never counts goal deposits as spending", () => {
    changeNotebook((d) => {
      for (const id of ["a", "b"])
        d.goals.push({
          id,
          name: id,
          target: 1000,
          account: "bank",
          due: "",
          saved: 0,
        });
    });
    adjustGoal("a", 800);
    expect(() => adjustGoal("b", 200.01)).toThrow();
    expect(() => adjustGoal("a", -801)).toThrow();
    adjustGoal("a", -200);
    adjustGoal("b", 400);
    expect(reserved(loadData(), "bank")).toBe(1000);
    expect(balance(loadData(), "bank")).toBe(1000);
    expect(allEntries(loadData())).toHaveLength(0);
  });
  it("includes only chosen account in reports and ledger filters", () => {
    saveEntry({ ...rent, planned: false });
    saveEntry({
      ...rent,
      id: "cash",
      amount: 25,
      account: "main",
      planned: false,
    });
    const d = loadData();
    expect(trends(d, "2024-01", 3).total.expense.actual).toBe(100.25);
    expect(trends(d, "2024-01", 3, "bank").change).toBe(75.25);
    expect(
      filterEntries(allEntries(d), { ...defaults, account: "main" }).map(
        (e) => e.id,
      ),
    ).toEqual(["cash"]);
  });
});
describe("recurring plans", () => {
  it.each([
    ["daily", "2024-02-01"],
    ["weekly", "2024-02-07"],
    ["monthly", "2024-02-29"],
    ["yearly", "2025-01-31"],
  ] as const)("anchors %s occurrences", (frequency, next) => {
    saveEntry(rent, false, 3, frequency);
    const rows = allEntries(loadData());
    expect(rows[1].date).toBe(next);
    expect(rows[0].series).toBeTruthy();
    expect(new Set(rows.map((e) => e.series)).size).toBe(1);
    expect(balance(loadData(), "bank")).toBe(1000);
  });
  it("posts once on the payment date, preserving the plan and reopening on deletion", () => {
    saveEntry(rent, false, 3);
    settle("p", "2024-02-02");
    expect(() => settle("p", "2024-02-03")).toThrow();
    const d = loadData();
    expect(balance(d, "bank")).toBe(924.75);
    expect(dashboard(d, "2024-01", new Date(2024, 0, 1)).upcoming).toEqual([]);
    expect(dashboard(d, "2024-02").totals.expense.actual).toBe(75.25);
    expect(() => removeEntry("2024-01", "p")).toThrow();
    removeEntry("2024-02", allEntries(d).find((e) => e.paidFor)?.id!);
    expect(
      dashboard(loadData(), "2024-01", new Date(2024, 0, 1)).upcoming,
    ).toHaveLength(1);
  });
  it("updates future unpaid entries without changing payments or other series", () => {
    saveEntry(rent, false, 4);
    saveEntry({ ...rent, id: "other" });
    const rows = allEntries(loadData()).filter((e) => e.series);
    settle(rows[2].id, rows[2].date);
    updateSchedule(
      rows[1].id,
      { category: "Rent", amount: 85, note: "new", account: "main" },
      true,
    );
    expect(
      allEntries(loadData())
        .filter((e) => e.planned && e.series)
        .map((e) => e.amount),
    ).toEqual([75.25, 85, 75.25, 85]);
    updateSchedule(rows[1].id, null, true);
    expect(
      allEntries(loadData())
        .filter((e) => e.planned)
        .map((e) => e.id),
    ).toEqual(["p", "other", rows[2].id]);
  });
  it("round-trips a complete notebook, including links, and merges twice safely", () => {
    saveEntry(rent, false, 3);
    settle("p", rent.date);
    changeNotebook((d) => {
      d.transfers.push(transfer);
      d.goals.push({
        id: "a",
        name: "Bicycle",
        target: 3000,
        account: "bank",
        saved: 100,
        due: "",
      });
    });
    const data = loadData();
    clearData();
    restore(data);
    restore(data, true);
    expect(loadData()).toEqual(data);
    expect(() =>
      parseBackup({ ...data, accounts: data.accounts.slice(0, 1) }),
    ).toThrow();
  });
});
