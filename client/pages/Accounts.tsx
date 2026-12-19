import Layout from "@/components/Layout";
import Notebook from "@/components/Notebook";
import {
  AccountsSelect,
  Amount,
  SheetForm,
  today,
  useLedger,
} from "@/components/LedgerControls";
import { accountOf, allEntries, changeNotebook } from "@/lib/storage";
import { balance, reserved } from "@/lib/ledger";
import { difference } from "@/lib/finance";
import { formatINR as money } from "@/lib/currency";
import { exportTransfers } from "@/lib/transactions";

export default function Accounts() {
  const { data, run, notice } = useLedger();
  const { accounts, transfers } = data;
  const names = new Map(accounts.map((a) => [a.id, a.name]));
  const totals = accounts.map((a) => ({
    ...a,
    value: balance(data, a.id),
    held: reserved(data, a.id),
  }));
  const sum = totals.reduce((s, a) => difference(s, -a.value), 0);
  return (
    <Layout>
      <p role="status" className="font-hand text-center text-emerald-700">
        {notice}
      </p>
      <div className="ledger-pages">
        <Notebook>
          <h2>Accounts</h2>
          <p className="text-xl">Combined balance · {money(sum)}</p>
          <p className="text-muted-foreground">
            Includes all recorded actuals. Opening amounts apply before your
            first entry.
          </p>
          {totals.map((a) => {
            const available = difference(a.value, a.held);
            const used =
              a.id === "main" ||
              data.goals.some((g) => g.account === a.id) ||
              transfers.some((t) => t.from === a.id || t.to === a.id) ||
              allEntries(data).some((e) => accountOf(e) === a.id);
            return (
              <section key={a.id} className="my-4">
                <div className="flex justify-between gap-3 flex-wrap text-xl">
                  <h3>{a.name}</h3>
                  <span
                    className={
                      a.value < 0 ? "text-rose-700" : "text-emerald-700"
                    }
                  >
                    {money(a.value)}
                  </span>
                </div>
                <p>Reserved for goals · {money(a.held)}</p>
                <p className={available < 0 ? "text-rose-700" : ""}>
                  {available < 0 ? "Shortfall" : "Available"} ·{" "}
                  {money(Math.abs(available))}
                </p>
                <details>
                  <summary className="ink-action">Edit account</summary>
                  <SheetForm
                    key={a.name + a.opening}
                    action="Update account"
                    onSave={(f) =>
                      run(
                        () =>
                          changeNotebook((d) => {
                            if (
                              d.accounts.some(
                                (b) =>
                                  b.id !== a.id &&
                                  b.name.toLowerCase() ===
                                    f.name.trim().toLowerCase(),
                              )
                            )
                              throw Error("Choose a unique account name.");
                            const row = d.accounts.find((b) => b.id === a.id);
                            if (!row) throw Error("Account no longer exists.");
                            row.name = f.name.trim();
                            row.opening = Number(f.amount);
                          }),
                        "Account updated",
                      )
                    }
                  >
                    <label>
                      Name
                      <input name="name" defaultValue={a.name} required />
                    </label>
                    <Amount
                      min={-90071992547409}
                      initial={a.opening}
                      label="Opening balance"
                    />
                  </SheetForm>
                  {!used && (
                    <button
                      className="text-rose-700 underline"
                      onClick={() => {
                        if (
                          confirm(
                            "Delete this account and its opening balance?",
                          )
                        )
                          run(
                            () =>
                              changeNotebook((d) => {
                                d.accounts = d.accounts.filter(
                                  (b) => b.id !== a.id,
                                );
                              }),
                            "Account removed",
                          );
                      }}
                    >
                      Delete unused account
                    </button>
                  )}
                </details>
              </section>
            );
          })}
          <h3 className="text-xl mt-4">New account</h3>
          <SheetForm
            action="Add account"
            onSave={(f) =>
              run(
                () =>
                  changeNotebook((d) => {
                    if (
                      !f.name.trim() ||
                      d.accounts.some(
                        (a) =>
                          a.name.toLowerCase() === f.name.trim().toLowerCase(),
                      )
                    )
                      throw Error("Choose a unique account name.");
                    d.accounts.push({
                      id: crypto.randomUUID(),
                      name: f.name.trim(),
                      opening: Number(f.amount),
                    });
                  }),
                "Account added",
              )
            }
          >
            <label>
              Account name
              <input name="name" placeholder="Cash, bank or card" required />
            </label>
            <Amount
              label="Starting balance"
              initial={0}
              min={-90071992547409}
            />
          </SheetForm>
        </Notebook>
        <Notebook>
          <h2>Transfers</h2>
          <p>
            Record money moved between your accounts. Transfers leave income and
            expenses unchanged.
          </p>
          {accounts.length < 2 ? (
            <p className="my-4">Add another account to record a transfer.</p>
          ) : (
            <SheetForm
              action="Record transfer"
              onSave={(f) =>
                run(
                  () =>
                    changeNotebook((d) => {
                      if (f.from === f.to)
                        throw Error("Choose two different accounts.");
                      d.transfers.push({
                        id: crypto.randomUUID(),
                        from: f.from,
                        to: f.to,
                        date: f.date,
                        amount: Number(f.amount),
                        note: f.note,
                      });
                    }),
                  "Transfer recorded",
                )
              }
            >
              <AccountsSelect
                accounts={accounts}
                field="from"
                label="From account"
              />
              <AccountsSelect
                accounts={accounts}
                field="to"
                label="To account"
                initial={accounts[1].id}
              />
              <Amount label="Transfer amount" />
              <label>
                Transfer date
                <input
                  type="date"
                  name="date"
                  required
                  defaultValue={today()}
                />
              </label>
              <label>
                Note
                <input name="note" />
              </label>
            </SheetForm>
          )}
          {transfers.length > 0 && (
            <button
              className="ink-action"
              onClick={() => exportTransfers(data)}
            >
              Export transfers CSV
            </button>
          )}
          {[...transfers]
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((t) => (
              <section key={t.id} className="my-4">
                <p>
                  {t.date} · {money(t.amount)}
                </p>
                <p>
                  {names.get(t.from)} → {names.get(t.to)} {t.note}
                </p>
                <button
                  className="underline text-rose-700"
                  onClick={() => {
                    if (
                      confirm(
                        "Remove this transfer from both account balances?",
                      )
                    )
                      run(
                        () =>
                          changeNotebook((d) => {
                            d.transfers = d.transfers.filter(
                              (row) => row.id !== t.id,
                            );
                          }),
                        "Transfer removed",
                      );
                  }}
                >
                  Remove transfer
                </button>
              </section>
            ))}
        </Notebook>
      </div>
    </Layout>
  );
}
