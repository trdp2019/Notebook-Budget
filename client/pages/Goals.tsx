import Layout from "@/components/Layout";
import Notebook from "@/components/Notebook";
import {
  AccountsSelect,
  Amount,
  SheetForm,
  today,
  useLedger,
} from "@/components/LedgerControls";
import { changeNotebook } from "@/lib/storage";
import { adjustGoal, balance, reserved } from "@/lib/ledger";
import { difference } from "@/lib/finance";
import { formatINR as money } from "@/lib/currency";
import { differenceInCalendarMonths, parseISO } from "date-fns";

export default function Goals() {
  const { data, run, notice } = useLedger();
  return (
    <Layout>
      <p role="status" className="font-hand text-center text-emerald-700">
        {notice}
      </p>
      <div className="ledger-pages">
        <Notebook>
          <h2>Savings goals</h2>
          <p>
            Set money aside inside an account. Reserving or releasing funds
            leaves your spending and account balance unchanged.
          </p>
          <SheetForm
            action="Create goal"
            onSave={(f) =>
              run(
                () =>
                  changeNotebook((d) => {
                    d.goals.push({
                      id: crypto.randomUUID(),
                      account: f.account,
                      name: f.name.trim(),
                      target: Number(f.amount),
                      saved: 0,
                      due: f.due,
                    });
                  }),
                "Goal created",
              )
            }
          >
            <label>
              Goal name
              <input name="name" required placeholder="Emergency fund" />
            </label>
            <AccountsSelect accounts={data.accounts} />
            <Amount label="Target amount" />
            <label>
              Target date (optional)
              <input name="due" type="date" />
            </label>
          </SheetForm>
          <h3 className="text-xl">Available to reserve</h3>
          {data.accounts.map((a) => (
            <p key={a.id}>
              {a.name} ·{" "}
              {money(difference(balance(data, a.id), reserved(data, a.id)))}
            </p>
          ))}
        </Notebook>
        <Notebook>
          <h2>Goal progress</h2>
          {!data.goals.length && (
            <p>Create your first goal to track contributions here.</p>
          )}
          {data.goals.map((g) => {
            const left = difference(g.target, g.saved);
            const months = g.due
              ? Math.max(
                  1,
                  1 + differenceInCalendarMonths(parseISO(g.due), new Date()),
                )
              : 0;
            return (
              <section className="mb-6" key={g.id}>
                <h3 className="text-xl">
                  {g.name} ·{" "}
                  {data.accounts.find((a) => a.id === g.account)?.name}
                </h3>
                <p>
                  {money(g.saved)} of {money(g.target)} ·{" "}
                  {Math.floor((100 * g.saved) / g.target)}%
                </p>
                <progress
                  aria-label={g.name}
                  className="w-full accent-emerald-700 h-2"
                  value={Math.min(g.saved, g.target)}
                  max={g.target}
                />
                {left <= 0 ? (
                  <p className="text-emerald-700">Goal reached</p>
                ) : (
                  <p>
                    {money(left)} left{" "}
                    {g.due &&
                      (g.due < today()
                        ? "· Target date passed"
                        : "· " +
                          money(
                            Math.ceil(Math.round(left * 100) / months) / 100,
                          ) +
                          " per month through " +
                          g.due)}
                  </p>
                )}
                <SheetForm
                  action="Update savings"
                  onSave={(f) =>
                    run(
                      () =>
                        adjustGoal(
                          g.id,
                          Number(f.amount) * Number(f.direction),
                        ),
                      "Savings updated",
                    )
                  }
                >
                  <label>
                    Action
                    <select name="direction">
                      <option value="1">Reserve</option>
                      <option value="-1">Release</option>
                    </select>
                  </label>
                  <Amount label="Contribution" />
                </SheetForm>
                <details>
                  <summary className="ink-action">Edit goal</summary>
                  <SheetForm
                    key={g.name + g.target + g.due}
                    action="Save goal"
                    onSave={(f) =>
                      run(
                        () =>
                          changeNotebook((d) => {
                            const item = d.goals.find((x) => x.id === g.id);
                            if (!item) throw Error("Goal unavailable.");
                            Object.assign(item, {
                              name: f.name.trim(),
                              target: Number(f.amount),
                              due: f.due,
                            });
                          }),
                        "Goal updated",
                      )
                    }
                  >
                    <label>
                      Name
                      <input name="name" required defaultValue={g.name} />
                    </label>
                    <Amount label="Target" initial={g.target} />
                    <label>
                      Due
                      <input type="date" name="due" defaultValue={g.due} />
                    </label>
                  </SheetForm>
                  <button
                    className="text-rose-700 underline"
                    onClick={() => {
                      if (
                        confirm(
                          "Delete this goal and release its reserved funds?",
                        )
                      )
                        run(
                          () =>
                            changeNotebook((d) => {
                              d.goals = d.goals.filter(
                                (row) => row.id !== g.id,
                              );
                            }),
                          "Goal removed",
                        );
                    }}
                  >
                    Delete goal
                  </button>
                </details>
              </section>
            );
          })}
        </Notebook>
      </div>
    </Layout>
  );
}
