import { addMonths, format, parseISO } from "date-fns";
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
const schema = v2.extend({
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
export interface BudgetTemplate {
  name: string;
  rows: Budget[];
}
export type Entry = Required<z.infer<typeof entry>>;
export type EntryType = Entry["type"];
export type Budget = Required<z.infer<typeof budget>>;
export interface MonthData {
  month: string;
  entries: Entry[];
}
export interface AppData {
  version: 3;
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
  const data = (
    old
      ? {
          ...legacy.strict().parse(input),
          version: 3,
          budgets: {},
          templates: [],
        }
      : input.version === 2
        ? { ...v2.strict().parse(input), version: 3, templates: [] }
        : schema.parse(input)
  ) as AppData;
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
  m.entries = m.entries.filter((e) => e.id !== id);
  save(data);
  return removed;
}

// Write a whole series or cross-month move in one storage operation.
export function saveEntry(first: Entry, editing = false, count = 1) {
  const data = loadData();
  const repeats = first.planned && !editing ? count : 1;
  if (!Number.isInteger(repeats) || repeats < 1 || repeats > 120)
    throw Error("Invalid repeat count");
  if (editing) {
    const source = Object.values(data.months).find((m) =>
      m.entries.some((e) => e.id === first.id),
    );
    if (!source) throw Error("Entry no longer exists");
    source.entries = source.entries.filter((e) => e.id !== first.id);
  }
  insert(data, first);
  for (let i = 1; i < repeats; i++) {
    insert(data, {
      ...first,
      id: crypto.randomUUID(),
      date: format(addMonths(parseISO(first.date), i), "yyyy-MM-dd"),
    });
  }
  save(data);
}

export function restore(input: unknown, merge = false) {
  const incoming = parseBackup(input);
  const current = loadData();
  const snapshot = JSON.stringify(current);
  if (merge) {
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
