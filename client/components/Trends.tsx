import { useState } from "react";
import Notebook from "./Notebook";
import { trends } from "@/lib/trends";
import { formatINRNoTrailing as money } from "@/lib/currency";
import type { AppData } from "@/lib/storage";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from "recharts";

export default function Trends({
  data,
  month,
}: {
  data: AppData;
  month: string;
}) {
  const [period, setPeriod] = useState(6);
  const [account, setAccount] = useState("");
  const [view, setView] = useState("flow");
  const { total, previous, points, categories, change } = trends(
    data,
    month,
    period,
    account,
  );
  const series =
    view === "flow"
      ? ["income", "spent"]
      : view === "balance"
        ? ["balance"]
        : view === "net"
          ? ["planned", "net"]
          : ["budget", "spent"];
  return (
    <Notebook innerClassName="font-hand mb-6">
      <h2 className="text-2xl">
        Trends · {points[0].month} – {month}
      </h2>
      <div className="flex flex-wrap gap-3 py-3">
        <select
          aria-label="Trend period"
          className="bg-transparent"
          value={period}
          onChange={(e) => setPeriod(Number(e.target.value))}
        >
          {[3, 6, 12, 24].map((n) => (
            <option key={n} value={n}>
              {n} months
            </option>
          ))}
        </select>
        <select
          aria-label="Trend account"
          className="bg-transparent max-w-full"
          value={account}
          onChange={(e) => {
            setAccount(e.target.value);
            if (view === "budget") setView("flow");
          }}
        >
          <option value="">All accounts</option>
          {data.accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Metric"
          className="bg-transparent max-w-full"
          value={view}
          onChange={(e) => setView(e.target.value)}
        >
          <option value="flow">Income and spending</option>
          <option value="balance">Closing balance</option>
          <option value="net">Planned and actual net</option>
          {!account && <option value="budget">Budget and spending</option>}
        </select>
      </div>
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="h-64 min-w-0 lg:col-span-2">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={points} margin={{ right: 14 }}>
              <CartesianGrid strokeDasharray="3 4" />
              <XAxis dataKey="label" minTickGap={15} />
              <YAxis
                width={48}
                tickFormatter={(n) =>
                  Intl.NumberFormat("en-IN", { notation: "compact" }).format(n)
                }
              />
              <Tooltip formatter={(n) => money(Number(n))} />
              <Legend />
              {series.map((key, i) => (
                <Line
                  key={key}
                  dataKey={key}
                  stroke={i ? "#be123c" : "#1d4ed8"}
                  strokeWidth={2.5}
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div>
          <p>Income · {money(total.income.actual)}</p>
          <p>Spent · {money(total.expense.actual)}</p>
          <p>Net · {money(total.net.actual)}</p>
          <p>
            Savings rate ·{" "}
            {total.income.actual
              ? ((total.net.actual * 100) / total.income.actual).toFixed(1) +
                "%"
              : "—"}
          </p>
          <p className="mt-2">
            Previous {period} months · {money(previous.expense.actual)} spent
          </p>
          <p className={change > 0 ? "text-rose-700" : "text-emerald-700"}>
            {change
              ? money(Math.abs(change)) +
                (change > 0 ? " more spending" : " less spending")
              : "No change in spending"}
          </p>
          {categories.length > 0 && (
            <h3 className="mt-3 text-xl">Top expenses</h3>
          )}
          {categories.slice(0, 5).map((c) => (
            <p key={c.category}>
              {c.category} · {money(c.actual)} (
              {Math.round((c.actual / total.expense.actual) * 100)}%)
            </p>
          ))}
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        Transfers affect individual balances only. The monthly charts below
        cover all accounts.
      </p>
    </Notebook>
  );
}
