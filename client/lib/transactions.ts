import { type Entry, type AppData, accountOf, loadData } from "./storage";
export const defaults = {
  query: "",
  category: "",
  account: "",
  status: "actual",
  from: "",
  to: "",
  allMonths: false,
};
export function filterEntries(entries: Entry[], f: typeof defaults) {
  const words = f.query.toLowerCase().trim().split(/\s+/);
  return entries
    .filter((e) => {
      if (f.status !== "both" && e.planned !== (f.status === "planned"))
        return false;
      if (f.account && accountOf(e) !== f.account) return false;
      if (f.category && e.category !== f.category) return false;
      if ((f.from && e.date < f.from) || (f.to && e.date > f.to)) return false;
      const text = [e.note, e.category, e.date, e.type, e.amount.toFixed(2)]
        .join(" ")
        .toLowerCase();
      return words.every((w) => text.includes(w));
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}

// Quote text and neutralize formula prefixes when opening in spreadsheets.
function cell(value: string) {
  const text = /^\s*[=+@-]|^[\t\r\n]/.test(value) ? "'" + value : value;
  return '"' + text.replace(/"/g, '""') + '"';
}
export function transactionsCsv(
  entries: Entry[],
  accounts = new Map([["main", "Main"]]),
) {
  const rows = entries.map((e) =>
    [
      e.date,
      e.type,
      e.planned ? "planned" : "actual",
      cell(accounts.get(accountOf(e)) ?? accountOf(e)),
      cell(e.category),
      cell(e.note),
      e.amount.toFixed(2),
    ].join(","),
  );
  return [
    "Date,Type,Status,Account,Category,Note,Amount (INR)",
    ...rows,
    "",
  ].join("\r\n");
}
export function exportCsv(entries: Entry[], scope: string) {
  download(
    transactionsCsv(
      entries,
      new Map(loadData().accounts.map((a) => [a.id, a.name])),
    ),
    scope,
  );
}
export function exportTransfers(data: AppData) {
  const names = new Map(data.accounts.map((a) => [a.id, a.name]));
  const rows = data.transfers.map((t) =>
    [
      t.date,
      cell(names.get(t.from)),
      cell(names.get(t.to)),
      t.amount.toFixed(2),
      cell(t.note),
    ].join(","),
  );
  download(
    ["Date,From,To,Amount (INR),Note", ...rows, ""].join("\r\n"),
    "transfers",
  );
}
function download(csv: string, scope: string) {
  const blob = new Blob(["\uFEFF", csv], {
    type: "text/csv;charset=utf-8",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "notebook-" + scope + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
