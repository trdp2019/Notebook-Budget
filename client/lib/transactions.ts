import type { Entry } from "./storage";
export const defaults = {
  query: "",
  category: "",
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
export function transactionsCsv(entries: Entry[]) {
  const rows = entries.map((e) =>
    [
      e.date,
      e.type,
      e.planned ? "planned" : "actual",
      cell(e.category),
      cell(e.note),
      e.amount.toFixed(2),
    ].join(","),
  );
  return ["Date,Type,Status,Category,Note,Amount (INR)", ...rows, ""].join(
    "\r\n",
  );
}
export function exportCsv(entries: Entry[], scope: string) {
  const blob = new Blob(["\uFEFF", transactionsCsv(entries)], {
    type: "text/csv;charset=utf-8",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "notebook-" + scope + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
