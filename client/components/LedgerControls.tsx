import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { loadData, type Account } from "@/lib/storage";
import { format } from "date-fns";

export function useLedger() {
  const [notice, setNotice] = useState("");
  const [data, setData] = useState(loadData);
  function refresh() {
    setData(loadData());
  }
  useEffect(() => {
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);
  function run(change: () => void, message: string) {
    try {
      change();
      refresh();
      setNotice(message);
      return true;
    } catch (e) {
      setNotice("");
      toast.error(
        e instanceof Error && e.name === "Error"
          ? e.message
          : "Could not save. Check amounts, dates and available storage.",
      );
      return false;
    }
  }
  return { data, run, notice, refresh };
}
export const today = () => format(new Date(), "yyyy-MM-dd");
export function AccountsSelect({
  accounts,
  label = "Account",
  initial = "main",
  field = "account",
}: {
  accounts: Account[];
  label?: string;
  initial?: string;
  field?: string;
}) {
  return (
    <label>
      {label}
      <select aria-label={label} name={field} defaultValue={initial} required>
        {accounts.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Amount({
  label = "Amount",
  field = "amount",
  initial,
  min = 0.01,
}: {
  label?: string;
  field?: string;
  initial?: number;
  min?: number;
}) {
  return (
    <label>
      {label}
      <input
        name={field}
        required
        type="number"
        step="0.01"
        min={min}
        defaultValue={initial}
        placeholder="₹ 0.00"
      />
    </label>
  );
}
export function SheetForm({
  children,
  onSave,
  action,
}: {
  children: ReactNode;
  onSave: (fields: Record<string, string>) => boolean;
  action: string;
}) {
  return (
    <form
      className="ledger-form"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const values = Object.fromEntries(new FormData(form)) as Record<
          string,
          string
        >;
        if (onSave(values)) form.reset();
      }}
    >
      {children}
      <button className="ink-action">{action}</button>
    </form>
  );
}
