import Templates from "@/components/tracker/Templates";
import Spending from "@/components/tracker/Spending";
import { useMonth } from "@/hooks/use-month";
import { summarize, difference, templateRows } from "@/lib/finance";
import { useEffect, useState } from "react";
import Layout from "@/components/Layout";
import Notebook from "@/components/Notebook";
import MonthSelector from "@/components/tracker/MonthSelector";
import { getMonth, loadData } from "@/lib/storage";
import { formatINRNoTrailing } from "@/lib/currency";
import { Input } from "@/components/ui/input";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  budgetKey,
  setBudget,
  type Budget,
  type EntryType,
} from "@/lib/storage";

export default function BudgetPlanning() {
  const [monthKey, setMonthKey] = useMonth();
  const data = loadData();
  const categories = data.settings.categories;
  const [newBudgetCategory, setNewBudgetCategory] = useState("");
  const [newBudgetAmount, setNewBudgetAmount] = useState("");
  const [kind, setKind] = useState<EntryType>("expense");
  const [error, setError] = useState("");
  const [, refresh] = useState(0);
  useEffect(() => {
    const sync = () => refresh((v) => v + 1);
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  const manual = data.budgets[monthKey] ?? [];
  const summary = summarize(getMonth(data, monthKey), manual);
  const { budgets, totalBudget, income, expense, net } = summary;
  const totalSpent = expense.actual,
    totalEarned = income.actual;
  const order = (c: string) =>
    categories.includes(c) ? categories.indexOf(c) : categories.length;
  budgets.sort((a, b) => order(a.category) - order(b.category));
  const comparisonData = budgets
    .filter((b) => b.budgetAmount > 0)
    .map((b) => ({
      category: b.category + (b.type === "income" ? " (income)" : ""),
      Budget: b.budgetAmount,
      Actual: b.actual,
    }));
  function commit(b: Budget, remove = false) {
    try {
      setBudget(monthKey, b, remove);
      setError("");
      refresh((v) => v + 1);
      return true;
    } catch {
      setError(
        "Could not save. Check available storage and enter a positive amount with up to two decimals.",
      );
      return false;
    }
  }
  function addNewBudget() {
    if (!newBudgetCategory || !(Number(newBudgetAmount) > 0)) {
      setError("Choose a category and enter a positive amount.");
      return;
    }
    if (
      commit({
        type: kind,
        category: newBudgetCategory,
        budgetAmount: Number(newBudgetAmount),
      })
    ) {
      setNewBudgetCategory("");
      setNewBudgetAmount("");
    }
  }
  return (
    <Layout
      headerRight={<MonthSelector value={monthKey} onChange={setMonthKey} />}
    >
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Notebook>
            <h2 className="font-hand text-2xl mb-4 mx-auto w-max">
              Budget Planning
            </h2>

            {/* Budget Overview */}
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 mb-6 py-4">
              <div className="text-center">
                <div className="text-2xl font-hand font-bold text-blue-600">
                  {formatINRNoTrailing(totalBudget)}
                </div>
                <div className="text-sm text-muted-foreground">
                  Total Budget
                </div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-hand font-bold text-green-600">
                  {formatINRNoTrailing(totalEarned)}
                </div>
                <div className="text-sm text-muted-foreground">
                  Total Earned
                </div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-hand font-bold text-red-600">
                  {formatINRNoTrailing(totalSpent)}
                </div>
                <div className="text-sm text-muted-foreground">Total Spent</div>
              </div>
              <div className="text-center">
                <div
                  className={`text-2xl font-hand font-bold ${net.actual >= 0 ? "text-green-600" : "text-red-600"}`}
                >
                  {formatINRNoTrailing(net.actual)}
                </div>
                <div className="text-sm text-muted-foreground">Net</div>
              </div>
            </div>

            <div className="font-hand mb-4">
              <Spending limit={totalBudget} actual={totalSpent} />
            </div>
            <Templates
              key={monthKey}
              data={data}
              month={monthKey}
              rows={templateRows(summary)}
              refresh={() => refresh((v) => v + 1)}
            />
            {/* Budget List */}
            <div className="space-y-3">
              {error && (
                <p role="alert" className="text-red-700">
                  {error}
                </p>
              )}
              {budgets.map((b) => (
                <div
                  key={monthKey + budgetKey(b)}
                  className="grid grid-cols-2 xl:grid-cols-4 items-center gap-2 font-hand"
                >
                  <span>{b.category}</span>
                  <div className="flex items-center">
                    ₹
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      aria-label={b.category + " " + b.type + " budget"}
                      key={b.budgetAmount}
                      defaultValue={b.budgetAmount || ""}
                      onBlur={(e) => {
                        const field = e.currentTarget;
                        if (
                          field.validity.valid &&
                          Number(field.value) === b.budgetAmount
                        )
                          return;
                        if (
                          !field.validity.valid ||
                          !commit({ ...b, budgetAmount: Number(field.value) })
                        ) {
                          field.value = String(b.budgetAmount);
                          setError(
                            "Budget not saved. Check storage and enter a nonnegative amount with up to two decimals.",
                          );
                        }
                      }}
                      className="min-w-0 bg-transparent border-none shadow-none"
                    />
                    {manual.some((m) => budgetKey(m) === budgetKey(b)) && (
                      <button
                        aria-label={
                          "Reset " + b.category + " budget to planned amount"
                        }
                        className="text-red-600 p-2"
                        onClick={() => commit(b, true)}
                      >
                        ×
                      </button>
                    )}
                  </div>
                  <span>
                    {b.type === "income" ? "Earned" : "Spent"}:{" "}
                    {formatINRNoTrailing(b.actual)}
                  </span>
                  {b.type === "expense" ? (
                    <Spending limit={b.budgetAmount} actual={b.actual} />
                  ) : (
                    <span>
                      Remaining ·{" "}
                      {formatINRNoTrailing(
                        Math.max(0, difference(b.budgetAmount, b.actual)),
                      )}
                    </span>
                  )}
                </div>
              ))}
            </div>

            {/* Add New Budget */}
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-2 mt-5 items-center font-hand">
              <select
                aria-label="Budget type"
                className="bg-transparent"
                value={kind}
                onChange={(e) => setKind(e.target.value as EntryType)}
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
              <select
                aria-label="Budget category"
                className="bg-transparent min-w-0"
                value={newBudgetCategory}
                onChange={(e) => setNewBudgetCategory(e.target.value)}
              >
                <option value="">Select category</option>
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <Input
                aria-label="Budget amount"
                type="number"
                min="0"
                step="0.01"
                value={newBudgetAmount}
                onChange={(e) => setNewBudgetAmount(e.target.value)}
                placeholder="₹ Amount"
                className="bg-transparent border-none shadow-none"
              />
              <button
                className="text-blue-600 underline"
                onClick={addNewBudget}
              >
                + Add Budget
              </button>
            </div>
          </Notebook>
        </div>

        <div className="space-y-6">
          <Notebook noMarginLines innerClassName="compact">
            <h2 className="font-hand text-2xl mb-4 mx-auto w-max">
              Budget vs Actual
            </h2>
            {comparisonData.length > 0 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={comparisonData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="category" />
                    <YAxis />
                    <RTooltip
                      formatter={(value) => formatINRNoTrailing(Number(value))}
                    />
                    <Bar
                      dataKey="Budget"
                      fill="#3b82f6"
                      stroke="#1e40af"
                      strokeWidth={1}
                    />
                    <Bar
                      dataKey="Actual"
                      fill="#ef4444"
                      stroke="#b91c1c"
                      strokeWidth={1}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-64 flex items-center justify-center text-muted-foreground font-hand">
                Set budgets to see comparison
              </div>
            )}
          </Notebook>
        </div>
      </div>
    </Layout>
  );
}
