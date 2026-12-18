import { useMonth } from "@/hooks/use-month";
import { dashboard } from "@/lib/finance";
import { useEffect, useState } from "react";
import Notebook from "@/components/Notebook";
import MonthSelector from "@/components/tracker/MonthSelector";
import Dashboard from "@/components/tracker/Dashboard";
import Transactions from "@/components/tracker/Transactions";
import { useDelete } from "@/hooks/use-delete";
import { EntryModal } from "@/components/tracker/EntryModal";
import { loadData } from "@/lib/storage";
import type { Entry } from "@/lib/storage";
import Layout from "@/components/Layout";

import { formatINR } from "@/lib/currency";
import {
  Line,
  LineChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from "recharts";

export default function Index() {
  const [monthKey, setMonthKey] = useMonth();

  const [, setVersion] = useState(0); // trigger refresh when storage changes

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key && e.key.includes("notebook-expense-tracker"))
        setVersion((v) => v + 1);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const data = loadData();
  const categories = data.settings.categories;
  const snapshot = dashboard(data, monthKey);
  const { totals } = snapshot;
  const { remove } = useDelete(() => setVersion((v) => v + 1));
  const onAdd = (e: Entry) => {
    setMonthKey(e.date.slice(0, 7));
    setVersion((v) => v + 1);
  };
  const [editing, setEditing] = useState<Entry | null>(null);
  const chartData = [
    {
      name: "Income",
      Planned: totals.income.planned,
      Actual: totals.income.actual,
    },
    {
      name: "Expense",
      Planned: totals.expense.planned,
      Actual: totals.expense.actual,
    },
    { name: "Net", Planned: totals.net.planned, Actual: totals.net.actual },
  ];

  return (
    <Layout
      headerRight={<MonthSelector value={monthKey} onChange={setMonthKey} />}
    >
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Dashboard month={monthKey} snapshot={snapshot} />
          <Notebook>
            <div className="flex items-center justify-between flex-wrap gap-2 mb-4 relative z-10">
              <h2 className="font-hand text-2xl mr-auto">Entries</h2>
              <div className="flex gap-4 font-hand">
                <EntryModal
                  monthKey={monthKey}
                  type="income"
                  categories={categories}
                  triggerLabel="+ Add Income"
                  onSubmit={onAdd}
                />
                <EntryModal
                  monthKey={monthKey}
                  type="expense"
                  categories={categories}
                  triggerLabel="+ Add Expense"
                  onSubmit={onAdd}
                />
              </div>
            </div>
            <Transactions
              data={data}
              month={monthKey}
              onEdit={setEditing}
              onDelete={remove}
            />
          </Notebook>
          {editing && (
            <EntryModal
              type={editing.type}
              categories={categories}
              triggerLabel=""
              onSubmit={(e) => {
                setMonthKey(e.date.slice(0, 7));
                setEditing(null);
                setVersion((v) => v + 1);
              }}
              initial={editing}
              onClose={() => setEditing(null)}
            />
          )}
        </div>

        <div className="space-y-8">
          <Notebook>
            <h2 className="font-hand text-2xl mb-4 mx-auto w-max">Summary</h2>
            <div className="space-y-2 font-hand">
              <div className="flex justify-between">
                <span>Income planned</span>
                <span className="text-emerald-600">
                  {formatINR(totals.income.planned)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Income actual</span>
                <span className="text-emerald-600">
                  {formatINR(totals.income.actual)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Expense planned</span>
                <span className="text-rose-600">
                  {formatINR(totals.expense.planned)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Expense actual</span>
                <span className="text-rose-600">
                  {formatINR(totals.expense.actual)}
                </span>
              </div>
              <div className="h-px bg-muted my-2" />
              <div className="flex justify-between">
                <span>Net planned</span>
                <span
                  className={
                    totals.net.planned >= 0
                      ? "text-emerald-600"
                      : "text-rose-600"
                  }
                >
                  {formatINR(totals.net.planned)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Net actual</span>
                <span
                  className={
                    totals.net.actual >= 0
                      ? "text-emerald-600"
                      : "text-rose-600"
                  }
                >
                  {formatINR(totals.net.actual)}
                </span>
              </div>
            </div>
          </Notebook>

          <Notebook>
            <h2 className="font-hand text-2xl mb-4 mx-auto w-max">Analytics</h2>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <RTooltip />
                  <Line
                    type="monotone"
                    dataKey="Planned"
                    stroke="#2563eb"
                    strokeWidth={3}
                  />
                  <Line
                    type="monotone"
                    dataKey="Actual"
                    stroke="#dc2626"
                    strokeWidth={3}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Notebook>
        </div>
      </div>
    </Layout>
  );
}
