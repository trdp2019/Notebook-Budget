import { useState } from "react";
import { format, parseISO, subMonths } from "date-fns";
import {
  type AppData,
  type Budget,
  applyBudgets,
  getMonth,
  getMonthKey,
  saveTemplate,
  deleteTemplate,
} from "@/lib/storage";
import { summarize, templateRows } from "@/lib/finance";
import { formatINRNoTrailing as money } from "@/lib/currency";
import { toast } from "sonner";

export default function Templates({
  data,
  month,
  rows,
  refresh,
}: {
  data: AppData;
  month: string;
  rows: Budget[];
  refresh: () => void;
}) {
  const [label, setLabel] = useState("");
  const [name, setName] = useState("");
  const date = parseISO(month + "-01");
  const prev = getMonthKey(subMonths(date, 1));
  const source = name
    ? (data.templates.find((t) => t.name === name)?.rows ?? [])
    : templateRows(summarize(getMonth(data, prev), data.budgets[prev]));
  function run(action: () => void, message: string) {
    try {
      action();
      refresh();
      toast.success(message);
    } catch (err) {
      toast.error(
        err instanceof Error && err.name === "Error"
          ? err.message
          : "Could not save changes. Check browser storage.",
      );
    }
  }
  return (
    <details className="font-hand mb-5">
      <summary className="cursor-pointer text-blue-700 underline">
        Budget templates
      </summary>
      <p className="mt-3">
        Save this month’s positive limits and income targets. Transactions stay
        in their original month.
      </p>
      <form
        className="flex flex-wrap items-center gap-2 my-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => {
            saveTemplate(label, rows);
            setName(label.trim());
            setLabel("");
          }, "Template saved");
        }}
      >
        <input
          aria-label="Template name"
          placeholder="Template name"
          className="bg-transparent min-w-0 border-b border-slate-400 py-1"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
        <button className="text-blue-700 underline">Save template</button>
      </form>
      <div className="flex flex-wrap gap-3 items-center">
        <select
          aria-label="Choose template"
          className="max-w-full bg-transparent py-2"
          value={name}
          onChange={(e) => setName(e.target.value)}
        >
          <option value="">Previous month · {prev}</option>
          {data.templates.map((t) => (
            <option key={t.name}>{t.name}</option>
          ))}
        </select>
        {name && (
          <button
            className="text-rose-700 underline"
            onClick={() => {
              if (
                confirm(
                  "Delete this template? Applied budgets will stay in place.",
                )
              )
                run(() => {
                  deleteTemplate(name);
                  setName("");
                }, "Template deleted");
            }}
          >
            Delete template
          </button>
        )}
      </div>
      {source.length ? (
        <>
          <ul className="my-2">
            {source.map((b) => (
              <li
                key={b.type + b.category}
                className="flex gap-2 justify-between"
              >
                <span>
                  {b.category} · {b.type}
                </span>
                <span>{money(b.budgetAmount)}</span>
              </li>
            ))}
          </ul>
          <p>Applying updates matching budgets and keeps other categories.</p>
          <button
            className="underline text-blue-700 py-2"
            onClick={() => {
              if (
                confirm(
                  "Apply these " +
                    source.length +
                    " budgets to " +
                    month +
                    " and update matching amounts?",
                )
              )
                run(() => applyBudgets(month, source), "Budgets applied");
            }}
          >
            Apply to {format(date, "MMMM yyyy")}
          </button>
        </>
      ) : (
        <p>No budgets to copy.</p>
      )}
    </details>
  );
}
