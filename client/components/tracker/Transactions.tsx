import { useState } from "react";
import { type AppData, type Entry, getMonth } from "@/lib/storage";
import { defaults, filterEntries, exportCsv } from "@/lib/transactions";
import { AnimatedTabs } from "../ui/animated-tabs";
import EntryList from "./EntryList";
import { Search, Download } from "lucide-react";

interface Props {
  data: AppData;
  month: string;
  onEdit: (e: Entry) => void;
  onDelete: (e: Entry) => void;
}
export default function Transactions({ data, month, onEdit, onDelete }: Props) {
  const [f, set] = useState(defaults);
  const [reset, setReset] = useState(0);
  const entries = f.allMonths
    ? Object.values(data.months).flatMap((m) => m.entries)
    : getMonth(data, month).entries;
  const categories = Array.from(
    new Set([
      ...data.settings.categories,
      ...entries.map((e) => e.category),
      f.category,
    ]),
  ).filter(Boolean);
  const matches = filterEntries(entries, f);
  const style =
    "min-w-0 w-full rounded bg-transparent border-b border-slate-400 py-1 px-1";
  return (
    <div className="font-hand">
      <label className="flex items-center gap-2">
        <Search size={17} aria-hidden />
        <input
          aria-label="Search transactions"
          type="search"
          placeholder="Search notes, categories or amounts"
          className={style}
          value={f.query}
          onChange={(e) => set({ ...f, query: e.target.value })}
        />
      </label>
      <details className="my-2">
        <summary className="cursor-pointer text-blue-700">
          Filters · {f.allMonths ? "All months" : "Selected month"} ·{" "}
          {f.status === "both" ? "Actual + planned" : f.status}
          {f.account
            ? " · " + data.accounts.find((a) => a.id === f.account)?.name
            : ""}
          {f.category ? " · " + f.category : ""}
          {f.from || f.to ? " · Date range" : ""}
        </summary>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 my-3 items-end">
          <select
            className={style}
            aria-label="Account filter"
            value={f.account}
            onChange={(e) => set({ ...f, account: e.target.value })}
          >
            <option value="">All accounts</option>
            {data.accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Category filter"
            className={style}
            value={f.category}
            onChange={(e) => set({ ...f, category: e.target.value })}
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <select
            aria-label="Entry status"
            className={style}
            value={f.status}
            onChange={(e) => set({ ...f, status: e.target.value })}
          >
            <option value="actual">Actual</option>
            <option value="planned">Planned</option>
            <option value="both">Actual + planned</option>
          </select>
          <select
            aria-label="Search period"
            className={style}
            value={f.allMonths ? "all" : "month"}
            onChange={(e) => set({ ...f, allMonths: e.target.value === "all" })}
          >
            <option value="month">This month</option>
            <option value="all">All months</option>
          </select>
          <label className="min-w-0">
            From
            <input
              type="date"
              className={style}
              value={f.from}
              onChange={(e) => set({ ...f, from: e.target.value })}
            />
          </label>
          <label className="min-w-0">
            To
            <input
              type="date"
              className={style}
              value={f.to}
              onChange={(e) => set({ ...f, to: e.target.value })}
            />
          </label>
          <button
            className="underline text-blue-700"
            onClick={() => {
              set(defaults);
              setReset((n) => n + 1);
            }}
          >
            Reset filters
          </button>
        </div>
        {f.from && f.to && f.from > f.to && (
          <p role="alert" className="text-rose-700">
            Start date must be on or before the end date.
          </p>
        )}
      </details>
      <AnimatedTabs
        key={reset}
        tabs={["All", "Income", "Expense"].map((label) => {
          const value = label.toLowerCase();
          const rows =
            value === "all" ? matches : matches.filter((e) => e.type === value);
          return {
            value,
            label,
            content: (
              <>
                <div className="flex justify-between gap-2 flex-wrap items-center mb-2">
                  <span aria-live="polite">
                    {rows.length} {rows.length === 1 ? "entry" : "entries"} ·{" "}
                    {f.allMonths ? "all months" : month}
                  </span>
                  <button
                    className="flex gap-1 items-center underline text-blue-700 disabled:text-muted-foreground"
                    disabled={!rows.length}
                    onClick={() =>
                      exportCsv(
                        rows,
                        (f.allMonths ? "all" : month) + "-" + value,
                      )
                    }
                  >
                    <Download size={15} />
                    Export CSV
                  </button>
                </div>
                {rows.length ? (
                  <EntryList
                    entries={rows}
                    data={data}
                    onEdit={onEdit}
                    onDelete={onDelete}
                  />
                ) : (
                  <p className="text-center py-5 text-muted-foreground">
                    {entries.length
                      ? "No matching entries. Try resetting the filters."
                      : "No entries yet."}
                  </p>
                )}
              </>
            ),
          };
        })}
      />
    </div>
  );
}
