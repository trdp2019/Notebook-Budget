import Layout from "@/components/Layout";
import Notebook from "@/components/Notebook";
import {
  AccountsSelect,
  Amount,
  SheetForm,
  today,
  useLedger,
} from "@/components/LedgerControls";
import {
  accountOf,
  allEntries,
  frequencies,
  saveEntry,
  type Frequency,
  type EntryType,
} from "@/lib/storage";
import { settle, updateSchedule } from "@/lib/ledger";
import { formatINR as money } from "@/lib/currency";
import { useState } from "react";

export default function Payments() {
  const { data, run, notice } = useLedger();
  const [filter, setFilter] = useState("Pending");
  const rows = allEntries(data);
  const paid = new Map(
    rows.filter((e) => e.paidFor).map((e) => [e.paidFor, e]),
  );
  const plans = rows
    .filter((e) => e.planned)
    .sort((a, b) => a.date.localeCompare(b.date));
  const date = today();
  const shown = plans.filter(
    (e) =>
      filter === "All" ||
      (filter === "Paid"
        ? paid.has(e.id)
        : !paid.has(e.id) && (filter === "Pending" || e.date < date)),
  );
  const categories = data.settings.categories;
  return (
    <Layout>
      <p role="status" className="font-hand text-center text-emerald-700">
        {notice}
      </p>
      <div className="ledger-pages">
        <Notebook>
          <h2>Recurring payments</h2>
          <p>
            Create a schedule of planned expenses or income. Mark each
            occurrence paid or received to record it in your ledger.
          </p>
          <SheetForm
            action="Create schedule"
            onSave={(f) =>
              run(
                () =>
                  saveEntry(
                    {
                      id: crypto.randomUUID(),
                      account: f.account,
                      type: f.type as EntryType,
                      category: f.category,
                      note: f.note,
                      date: f.date,
                      amount: Number(f.amount),
                      planned: true,
                    },
                    false,
                    Number(f.count),
                    f.frequency as Frequency,
                  ),
                "Schedule created",
              )
            }
          >
            <label>
              Type
              <select name="type">
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </label>
            <AccountsSelect accounts={data.accounts} />
            <label>
              Category
              <select
                name="category"
                defaultValue={
                  categories.includes("Rent") ? "Rent" : categories[0]
                }
                required
              >
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Description
              <input name="note" placeholder="Rent or subscription" />
            </label>
            <label>
              First due date
              <input name="date" type="date" required defaultValue={date} />
            </label>
            <Amount label="Payment amount" />
            <label>
              Frequency
              <select name="frequency" defaultValue="monthly">
                {frequencies.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <label>
              Occurrences
              <input
                type="number"
                min="1"
                max="120"
                name="count"
                required
                defaultValue="12"
              />
            </label>
          </SheetForm>
          <p>
            Choose 1–120 occurrences, including the first. Edit individual dates
            under Home → Filters → Planned.
          </p>
        </Notebook>
        <Notebook>
          <h2>Payment calendar</h2>
          <div className="flex flex-wrap gap-4 mb-3">
            {["Pending", "Overdue", "Paid", "All"].map((f) => (
              <button
                key={f}
                aria-pressed={filter === f}
                className={
                  filter === f ? "underline font-bold" : "text-blue-700"
                }
                onClick={() => setFilter(f)}
              >
                {f}
              </button>
            ))}
          </div>
          {!shown.length && <p>No matching plans.</p>}
          {shown.map((e) => {
            const actual = paid.get(e.id);
            const status = actual
              ? e.type === "income"
                ? "Received"
                : "Paid"
              : e.date < date
                ? "Overdue"
                : e.date === date
                  ? "Due today"
                  : "Upcoming";
            return (
              <section key={e.id} className="mb-5">
                <p
                  className={
                    status === "Overdue"
                      ? "text-rose-700"
                      : "text-muted-foreground"
                  }
                >
                  {e.date} · {status} · {e.frequency ?? "one time"}
                </p>
                <p className="text-xl">
                  {e.category} · {money(e.amount)}
                </p>
                <p>
                  {data.accounts.find((a) => a.id === accountOf(e))?.name} ·{" "}
                  {e.type} {e.note}
                </p>
                {actual ? (
                  <p className="text-emerald-700">
                    {money(actual.amount)} on {actual.date}
                  </p>
                ) : (
                  <>
                    <SheetForm
                      action={
                        e.type === "income" ? "Mark received" : "Mark paid"
                      }
                      onSave={(f) =>
                        run(
                          () => settle(e.id, f.date),
                          "Recorded in the ledger",
                        )
                      }
                    >
                      <label>
                        Payment date
                        <input
                          type="date"
                          name="date"
                          defaultValue={date}
                          required
                        />
                      </label>
                    </SheetForm>
                    <details>
                      <summary className="ink-action">Edit or skip</summary>
                      <SheetForm
                        key={JSON.stringify(e)}
                        action="Update plan"
                        onSave={(f) =>
                          run(
                            () =>
                              updateSchedule(
                                e.id,
                                {
                                  amount: Number(f.amount),
                                  account: f.account,
                                  note: f.note,
                                  category: f.category,
                                },
                                f.scope === "future",
                              ),
                            "Plan updated",
                          )
                        }
                      >
                        <AccountsSelect
                          accounts={data.accounts}
                          initial={accountOf(e)}
                        />
                        <Amount initial={e.amount} />
                        <label>
                          Category
                          <select name="category" defaultValue={e.category}>
                            {Array.from(
                              new Set([...categories, e.category]),
                            ).map((c) => (
                              <option key={c}>{c}</option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Note
                          <input name="note" defaultValue={e.note} />
                        </label>
                        {e.series && (
                          <label>
                            Apply changes
                            <select name="scope">
                              <option value="one">Only this occurrence</option>
                              <option value="future">
                                This and later unpaid entries
                              </option>
                            </select>
                          </label>
                        )}
                      </SheetForm>
                      <div className="flex flex-wrap gap-4 text-rose-700 underline">
                        <button
                          onClick={() => {
                            if (
                              confirm("Remove this occurrence from your plan?")
                            )
                              run(
                                () => updateSchedule(e.id, null, false),
                                "Occurrence skipped",
                              );
                          }}
                        >
                          Skip occurrence
                        </button>
                        {e.series && (
                          <button
                            onClick={() => {
                              if (
                                confirm(
                                  "Remove this and all later unpaid plans in this series?",
                                )
                              )
                                run(
                                  () => updateSchedule(e.id, null, true),
                                  "Schedule stopped",
                                );
                            }}
                          >
                            Stop from here
                          </button>
                        )}
                      </div>
                    </details>
                  </>
                )}
              </section>
            );
          })}
        </Notebook>
      </div>
    </Layout>
  );
}
