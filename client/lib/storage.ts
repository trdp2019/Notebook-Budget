import {
  addDays,
  addWeeks,
  addYears,
  addMonths,
  format,
  parseISO,
} from "date-fns";
import { z } from "zod";

const name = z.string().refine((s) => !!s.trim());
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const amount = z
  .number()
  .finite()
  .nonnegative()
  .refine(
    (n) =>
      Number.isSafeInteger(Math.round(n * 100)) &&
      Math.round(n * 100) / 100 === n,
  );
const type = z.enum(["income", "expense"]);
const entry = z.object({
  id: name,
  type,
  category: name,
  note: z.string(),
  planned: z.boolean(),
  date: z.string().date(),
  amount: amount.refine((n) => n > 0),
});
const budget = z.object({ category: name, type, budgetAmount: amount });
const legacy = z.object({
  months: z.record(month, z.object({ month, entries: z.array(entry) })),
  settings: z.object({
    categories: z.array(name).refine((a) => new Set(a).size === a.length),
  }),
});
const v2 = legacy.extend({
  version: z.literal(2),
  budgets: z.record(month, z.array(budget)),
});
const v3 = v2.extend({
  version: z.literal(3),
  templates: z
    .array(
      z.object({
        name: name.refine((n) => n === n.trim()),
        rows: z.array(budget).min(1),
      }),
    )
    .refine(
      (list) =>
        new Set(list.map((t) => t.name.toLowerCase())).size === list.length,
    ),
});
export const frequencies = ["daily", "weekly", "monthly", "yearly"] as const;
export type Frequency = (typeof frequencies)[number];
const positive = amount.refine((n) => n > 0);
const signed = z.number().refine((n) => amount.safeParse(Math.abs(n)).success);
const account = z.object({ id: name, name, opening: signed });
const transfer = z.object({
  id: name,
  from: name,
  to: name,
  date: z.string().date(),
  amount: positive,
  note: z.string(),
});
const goal = z.object({
  id: name,
  name,
  account: name,
  target: positive,
  saved: amount,
  due: z.union([z.literal(""), z.string().date()]),
});
const extra = z.object({
  account: name.optional(),
  series: name.optional(),
  frequency: z.enum(frequencies).optional(),
  paidFor: name.optional(),
});
const schema = v3.extend({
  version: z.literal(4),
  accounts: z.array(account).min(1),
  transfers: z.array(transfer),
  goals: z.array(goal),
  months: z.record(
    month,
    z.object({ month, entries: z.array(entry.merge(extra)) }),
  ),
});
export type Account = Required<z.infer<typeof account>>;
export type Transfer = Required<z.infer<typeof transfer>>;
export type Goal = Required<z.infer<typeof goal>>;
export const accountOf = (e: Entry) => e.account ?? "main";
export const allEntries = (data: AppData) =>
  Object.values(data.months).flatMap((m) => m.entries);
export const paidIds = (data: AppData) =>
  new Set(
    allEntries(data)
      .map((e) => e.paidFor)
      .filter(Boolean),
  );
export interface BudgetTemplate {
  name: string;
  rows: Budget[];
}
export type Entry = Required<z.infer<typeof entry>> &
  Partial<z.infer<typeof extra>>;
export type EntryType = Entry["type"];
export type Budget = Required<z.infer<typeof budget>>;
export interface MonthData {
  month: string;
  entries: Entry[];
}
export interface AppData {
  version: 4;
  accounts: Account[];
  transfers: Transfer[];
  goals: Goal[];
  templates: BudgetTemplate[];
  months: Record<string, MonthData>;
  settings: { categories: string[] };
  budgets: Record<string, Budget[]>;
}

const KEY = "notebook-expense-tracker-v1";
const RECOVERY = KEY + "-recovery";
const legacyKeys = () =>
  Object.keys(localStorage).filter((k) =>
    /^budgets-\d{4}-(0[1-9]|1[0-2])$/.test(k),
  );
export const getMonthKey = (date = new Date()) => format(date, "yyyy-MM");
export const getMonth = (data: AppData, key: string): MonthData =>
  data.months[key] ?? { month: key, entries: [] };
export const budgetKey = (b: Pick<Budget, "type" | "category">) =>
  b.type + ":" + b.category;

function insert(data: AppData, e: Entry) {
  const key = e.date.slice(0, 7);
  (data.months[key] ??= { month: key, entries: [] }).entries.push(e);
}

export function parseBackup(input: unknown): AppData {
  const old = !input || typeof input !== "object" || !("version" in input);
  const base = old
    ? { ...legacy.strict().parse(input), budgets: {}, templates: [] }
    : input.version === 2
      ? { ...v2.strict().parse(input), templates: [] }
      : input.version === 3
        ? v3.strict().parse(input)
        : null;
  const data = (
    base
      ? {
          ...base,
          version: 4,
          accounts: [{ id: "main", name: "Main", opening: 0 }],
          transfers: [],
          goals: [],
        }
      : schema.parse(input)
  ) as AppData;
  const accounts = new Set(data.accounts.map((a) => a.id));
  if (
    !accounts.has("main") ||
    new Set(data.accounts.map((a) => a.name.trim().toLowerCase())).size !==
      data.accounts.length
  )
    throw Error("Invalid account list");
  for (const items of [data.accounts, data.goals, data.transfers]) {
    if (new Set(items.map((i) => i.id)).size !== items.length)
      throw Error("Duplicate ID");
  }
  for (const t of data.transfers) {
    if (t.from === t.to || !accounts.has(t.from) || !accounts.has(t.to))
      throw Error("Invalid transfer");
  }
  for (const g of data.goals)
    if (!accounts.has(g.account)) throw Error("Unknown goal account");
  const plans = new Map(
    allEntries(data)
      .filter((e) => e.planned)
      .map((e) => [e.id, e]),
  );
  const settled = new Set<string>();
  for (const e of allEntries(data)) {
    if (!accounts.has(accountOf(e))) throw Error("Unknown account");
    if (Boolean(e.series) !== Boolean(e.frequency) || (e.series && !e.planned))
      throw Error("Invalid schedule");
    if (e.paidFor) {
      if (
        e.planned ||
        plans.get(e.paidFor)?.type !== e.type ||
        settled.has(e.paidFor)
      )
        throw Error("Invalid payment");
      settled.add(e.paidFor);
    }
  }
  const seen = new Set<string>();
  const moved: Entry[] = [];
  for (const [key, m] of Object.entries(data.months)) {
    if (key !== m.month) throw Error("Invalid month");
    m.entries = m.entries.filter((e) => {
      if (seen.has(e.id)) throw Error("Duplicate entry");
      seen.add(e.id);
      if (e.date.slice(0, 7) === key) return true;
      if (!old) throw Error("Incorrect entry month");
      moved.push(e);
      return false;
    });
  }
  moved.forEach((e) => insert(data, e));
  for (const rows of [
    ...Object.values(data.budgets),
    ...data.templates.map((t) => t.rows),
  ]) {
    if (new Set(rows.map(budgetKey)).size !== rows.length)
      throw Error("Duplicate budget");
  }
  return data;
}

export function loadData(): AppData {
  const raw = localStorage.getItem(KEY);
  const input =
    raw === null
      ? {
          months: {},
          settings: {
            categories: [
              "Salary",
              "Freelance",
              "Food",
              "Rent",
              "Transport",
              "Utilities",
              "Entertainment",
              "Health",
              "Savings",
              "Misc",
            ],
          },
        }
      : JSON.parse(raw);
  const data = parseBackup(input);
  if (input.version === undefined) {
    for (const k of legacyKeys()) {
      const key = k.slice(8);
      const rows = z
        .array(
          budget.omit({ type: true }).extend({
            budgetAmount: z
              .number()
              .finite()
              .nonnegative()
              .transform((n) => Math.round(n * 100) / 100),
          }),
        )
        .parse(JSON.parse(localStorage.getItem(k)!));
      data.budgets[key] = rows
        .filter((b) => b.budgetAmount > 0)
        .map((b) => {
          const matches = getMonth(data, key).entries.filter(
            (e) => e.category === b.category,
          );
          const income = matches.length
            ? matches.every((e) => e.type === "income")
            : ["Salary", "Freelance"].includes(b.category);
          return {
            category: b.category,
            budgetAmount: b.budgetAmount,
            type: income ? "income" : "expense",
          };
        });
    }
    return parseBackup(data);
  }
  return data;
}

export function changeNotebook(change: (data: AppData) => void) {
  const data = loadData();
  change(data);
  save(data);
}
function save(data: AppData) {
  localStorage.setItem(KEY, JSON.stringify(parseBackup(data)));
}
export const getCategories = () => loadData().settings.categories;
export function setCategories(categories: string[]) {
  const data = loadData();
  data.settings.categories = categories;
  save(data);
}
export function setBudget(key: string, b: Budget, remove = false) {
  const data = loadData();
  const rows = (data.budgets[key] ?? []).filter(
    (r) => budgetKey(r) !== budgetKey(b),
  );
  if (!remove) rows.push(b);
  data.budgets[key] = rows;
  save(data);
}
export function removeEntry(key: string, id: string) {
  const data = loadData();
  const m = getMonth(data, key);
  const removed = m.entries.find((e) => e.id === id);
  if (!removed) throw Error("Entry no longer exists");
  if (paidIds(data).has(id)) throw Error("Remove the linked payment first.");
  m.entries = m.entries.filter((e) => e.id !== id);
  save(data);
  return removed;
}

// Write a whole series or cross-month move in one storage operation.
export function saveEntry(
  first: Entry,
  editing = false,
  count = 1,
  frequency: Frequency = "monthly",
) {
  const data = loadData();
  const repeats = first.planned && !editing ? count : 1;
  if (!Number.isInteger(repeats) || repeats < 1 || repeats > 120)
    throw Error("Invalid repeat count");
  if (editing) {
    const source = Object.values(data.months).find((m) =>
      m.entries.some((e) => e.id === first.id),
    );
    if (!source) throw Error("Entry no longer exists");
    if (paidIds(data).has(first.id)) throw Error("Settled plan");
    source.entries = source.entries.filter((e) => e.id !== first.id);
  }
  if (repeats > 1) first = { ...first, series: crypto.randomUUID(), frequency };
  const advance = {
    daily: addDays,
    weekly: addWeeks,
    monthly: addMonths,
    yearly: addYears,
  }[frequency];
  insert(data, first);
  for (let i = 1; i < repeats; i++) {
    insert(data, {
      ...first,
      id: crypto.randomUUID(),
      date: format(advance(parseISO(first.date), i), "yyyy-MM-dd"),
    });
  }
  save(data);
}

export function restore(input: unknown, merge = false) {
  const incoming = parseBackup(input);
  const current = loadData();
  const snapshot = JSON.stringify(current);
  if (merge) {
    for (const key of ["accounts", "goals", "transfers"] as const) {
      const existing = new Set(current[key].map((item) => item.id));
      for (const item of incoming[key])
        if (!existing.has(item.id)) {
          if (
            key === "accounts" &&
            current.accounts.some(
              (a) =>
                a.name.toLowerCase() === (item as Account).name.toLowerCase(),
            )
          )
            throw Error("Account name conflict");
          (current[key] as (Account | Goal | Transfer)[]).push(item);
        }
    }
    const ids = new Set(
      Object.values(current.months).flatMap((m) => m.entries.map((e) => e.id)),
    );
    for (const m of Object.values(incoming.months)) {
      current.months[m.month] ??= { month: m.month, entries: [] };
      for (const e of m.entries) if (!ids.has(e.id)) insert(current, e);
    }
    for (const [key, rows] of Object.entries(incoming.budgets)) {
      const existing = (current.budgets[key] ??= []);
      const keys = new Set(existing.map(budgetKey));
      existing.push(...rows.filter((b) => !keys.has(budgetKey(b))));
    }
    const names = new Set(current.templates.map((t) => t.name.toLowerCase()));
    current.templates.push(
      ...incoming.templates.filter((t) => !names.has(t.name.toLowerCase())),
    );
    current.settings.categories = Array.from(
      new Set([
        ...current.settings.categories,
        ...incoming.settings.categories,
      ]),
    );
  }
  const previous = localStorage.getItem(RECOVERY);
  localStorage.setItem(RECOVERY, snapshot);
  try {
    save(merge ? current : incoming);
  } catch (error) {
    // A failed main write must not consume the previous recovery point.
    if (previous === null) localStorage.removeItem(RECOVERY);
    else localStorage.setItem(RECOVERY, previous);
    throw error;
  }
}
export const hasRecovery = () => localStorage.getItem(RECOVERY) !== null;
export const recover = () =>
  restore(JSON.parse(localStorage.getItem(RECOVERY)!));
export function clearData() {
  [...legacyKeys(), RECOVERY, KEY].forEach((k) => localStorage.removeItem(k));
}

// Preserve the original strings even when a legacy record cannot be parsed.
export function rawNotebook() {
  return Object.fromEntries(
    [KEY, RECOVERY, ...legacyKeys()].map((k) => [k, localStorage.getItem(k)]),
  );
}

export function saveTemplate(label: string, rows: Budget[]) {
  const data = loadData();
  const name = label.trim();
  if (!name || !rows.length)
    throw Error("Enter a name and set at least one budget.");
  if (data.templates.some((t) => t.name.toLowerCase() === name.toLowerCase()))
    throw Error("This name is in use. Choose a different name.");
  data.templates.push({ name, rows });
  save(data);
}
export function deleteTemplate(name: string) {
  const data = loadData();
  data.templates = data.templates.filter((t) => t.name !== name);
  save(data);
}
export function applyBudgets(key: string, rows: Budget[]) {
  const data = loadData();
  const updates = new Map(
    (data.budgets[key] ?? []).map((b) => [budgetKey(b), b]),
  );
  for (const b of rows) updates.set(budgetKey(b), b);
  data.budgets[key] = Array.from(updates.values());
  save(data);
}
