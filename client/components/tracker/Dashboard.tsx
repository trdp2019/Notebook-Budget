import { difference, type dashboard } from "@/lib/finance";

import { formatINRNoTrailing as money } from "@/lib/currency";
import { format, parseISO } from "date-fns";
import Notebook from "../Notebook";
import Spending from "./Spending";

export default function Dashboard({
  month,
  snapshot,
}: {
  month: string;
  snapshot: ReturnType<typeof dashboard>;
}) {
  const {
    totals,
    opening,
    closing,
    over,
    unallocated,
    days,
    daily,
    savingsRate,
    upcoming,
  } = snapshot;
  const { income, expense, net, totalBudget } = totals;
  const date = parseISO(month + "-01");
  const metrics = [
    ["Income", money(income.actual), "text-emerald-700"],
    ["Spent", money(expense.actual), "text-rose-700"],
    [
      "Monthly net",
      money(net.actual),
      net.actual < 0 ? "text-rose-700" : "text-blue-700",
    ],
    [
      "Savings rate",
      savingsRate !== null ? savingsRate.toFixed(1) + "%" : "—",
      "",
    ],
  ];
  return (
    <Notebook innerClassName="font-hand">
      <div className="flex flex-wrap gap-2 justify-between items-baseline mb-3">
        <h2 className="text-2xl">{format(date, "MMMM yyyy")} at a glance</h2>
        <a href="/budget-planning" className="underline text-blue-700">
          Plan budget
        </a>
      </div>
      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
        {metrics.map(([label, value, tone]) => (
          <div key={label}>
            <dt className="text-muted-foreground">{label}</dt>
            <dd className={"text-2xl " + tone}>{value}</dd>
          </div>
        ))}
      </dl>
      <div className="grid sm:grid-cols-2 gap-x-8 gap-y-2">
        <div>
          <p>Expense budget · {money(totalBudget)}</p>
          <Spending limit={totalBudget} actual={expense.actual} />
          {daily !== null && (
            <p>
              {money(daily)} per day for {days} {days === 1 ? "day" : "days"}
            </p>
          )}
        </div>
        <div>
          <p>Opening balance · {money(opening)}</p>
          <p>Closing balance · {money(closing)}</p>
          <p className="text-sm text-muted-foreground">
            Includes starting balances across all accounts.
          </p>
        </div>
      </div>
      {over.length > 0 && (
        <a href="/budget-planning" className="mt-2 text-rose-700 underline">
          {over
            .map(
              (b) =>
                b.category +
                " over by " +
                money(difference(b.actual, b.budgetAmount)),
            )
            .join(" · ")}
        </a>
      )}
      {unallocated > 0 && totalBudget > 0 && (
        <p className="text-amber-800">
          {money(unallocated)} spent outside budgeted categories
        </p>
      )}
      {upcoming.length > 0 && (
        <details className="mt-2">
          <summary className="cursor-pointer text-blue-700">
            Upcoming planned expenses ({upcoming.length})
          </summary>
          <ul>
            {upcoming.map((e) => (
              <li key={e.id} className="flex justify-between gap-2">
                <span>
                  {format(parseISO(e.date), "MMM d")} · {e.category} {e.note}
                </span>
                <span>{money(e.amount)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </Notebook>
  );
}
