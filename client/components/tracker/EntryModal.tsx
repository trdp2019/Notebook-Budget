import { useEffect, useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import type { Entry, EntryType } from "@/lib/storage";
import { saveEntry, getMonthKey } from "@/lib/storage";
import { format } from "date-fns";

interface Props {
  type: EntryType;
  categories: string[];
  triggerLabel: string;
  onSubmit: (entry: Entry) => void;
  monthKey?: string;
  initial?: Entry | null;
  onClose?: () => void;
}

export function EntryModal({
  monthKey,
  type,
  categories,
  triggerLabel,
  onSubmit,
  initial,
  onClose,
}: Props) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(
    initial?.date ?? format(new Date(), "yyyy-MM-dd"),
  );
  const [category, setCategory] = useState(
    initial?.category ?? categories[0] ?? "Misc",
  );
  const [note, setNote] = useState(initial?.note ?? "");
  const [amountStr, setAmountStr] = useState(
    initial?.amount != null ? String(initial.amount) : "",
  );
  const [planned, setPlanned] = useState(initial?.planned ?? false);
  const [recurring, setRecurring] = useState(false);
  const [recurringMonths, setRecurringMonths] = useState("1");

  const [error, setError] = useState("");
  function reset() {
    setDate(
      monthKey && monthKey !== getMonthKey()
        ? monthKey + "-01"
        : format(new Date(), "yyyy-MM-dd"),
    );
    const preferred = type === "expense" ? "Food" : "Salary";
    setCategory(
      categories.includes(preferred) ? preferred : (categories[0] ?? "Misc"),
    );
    setNote("");
    setAmountStr("");
    setPlanned(false);
    setRecurring(false);
    setRecurringMonths("1");
    setError("");
  }
  useEffect(() => {
    if (initial) setOpen(true);
  }, [initial]);
  const title = useMemo(
    () => (initial ? `Edit ${type}` : `Add ${type}`),
    [initial, type],
  );

  const handleSubmit = () => {
    const parsed = Number(amountStr);
    if (
      !category ||
      !date ||
      !(parsed > 0) ||
      !Number.isSafeInteger(Math.round(parsed * 100)) ||
      Math.round(parsed * 100) / 100 !== parsed
    ) {
      setError(
        "Enter a date, category and positive amount with up to two decimals.",
      );
      return;
    }
    const months = planned && recurring ? Number(recurringMonths) : 1;
    if (!Number.isInteger(months) || months < 1 || months > 120) {
      setError("Choose 1 to 120 whole months.");
      return;
    }
    const first: Entry = {
      id: initial?.id ?? crypto.randomUUID(),
      type,
      date,
      category,
      note,
      amount: parsed,
      planned,
    };
    try {
      saveEntry(first, !!initial, months);
    } catch {
      setError("Unable to save. Check the date and available browser storage.");
      return;
    }
    onSubmit(first);
    setOpen(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (v && !initial) reset();
        setOpen(v);
        if (!v) onClose?.();
      }}
    >
      {triggerLabel && (
        <DialogTrigger asChild>
          <button
            className={`cursor-pointer underline font-hand ${type === "income" ? "text-blue-600" : "text-red-600"}`}
          >
            {triggerLabel}
          </button>
        </DialogTrigger>
      )}
      <DialogContent className="w-[94vw] max-h-[90dvh] overflow-y-auto sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle className="font-hand text-2xl">{title}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 py-2 font-hand">
          <div className="grid grid-cols-3 items-center gap-2">
            <Label className="col-span-1">Date</Label>
            <Input
              className="col-span-2"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-3 items-center gap-2">
            <Label className="col-span-1">Category</Label>
            <Select value={category} onValueChange={(v) => setCategory(v)}>
              <SelectTrigger className="col-span-2">
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-3 items-center gap-2">
            <Label className="col-span-1">Note</Label>
            <Input
              className="col-span-2"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Details"
            />
          </div>
          <div className="grid grid-cols-3 items-center gap-2">
            <Label className="col-span-1">Amount</Label>
            <Input
              className="col-span-2"
              type="number"
              step="0.01"
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
            />
          </div>
          <label className="flex items-center gap-3">
            <Checkbox
              checked={planned}
              onCheckedChange={(v) => {
                setPlanned(Boolean(v));
                if (!v) setRecurring(false);
              }}
            />
            Planned (budget)
          </label>
          {planned && !initial && (
            <div className="grid grid-cols-3 items-center gap-2">
              <Label className="col-span-1">Recurring</Label>
              <div className="col-span-2 flex items-center flex-wrap gap-2">
                <Checkbox
                  checked={recurring}
                  onCheckedChange={(v) => setRecurring(Boolean(v))}
                />
                {recurring && (
                  <>
                    <span className="font-hand">for</span>
                    <Input
                      className="w-20"
                      type="number"
                      min={1}
                      step="1"
                      value={recurringMonths}
                      onChange={(e) => setRecurringMonths(e.target.value)}
                    />
                    <span className="font-hand">months</span>
                  </>
                )}
              </div>
            </div>
          )}
          {error && (
            <p role="alert" className="text-red-700">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setOpen(false);
                onClose?.();
              }}
            >
              Cancel
            </Button>
            <Button onClick={handleSubmit}>{initial ? "Save" : "Add"}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
