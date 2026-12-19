import { spending } from "@/lib/finance";
import { formatINRNoTrailing as money } from "@/lib/currency";

export default function Spending({
  limit,
  actual,
}: {
  limit: number;
  actual: number;
}) {
  const { remaining, percent, status } = spending(limit, actual);
  if (!limit)
    return (
      <span className="text-muted-foreground">
        {actual ? "Unbudgeted · " + money(actual) : "No budget set"}
      </span>
    );
  const tone =
    status === "over"
      ? "text-rose-700"
      : status === "near" || status === "full"
        ? "text-amber-800"
        : "text-emerald-700";
  return (
    <div className={tone}>
      <span>
        {status === "over"
          ? "Over by " + money(-remaining)
          : status === "full"
            ? "Limit reached"
            : money(remaining) + " left"}{" "}
        · {percent}% used
      </span>
      <div className="my-1.5 h-1.5 rounded-full bg-stone-300/60">
        <div
          className="rounded-full h-full bg-current"
          style={{ width: Math.min(100, percent) + "%" }}
        />
      </div>
    </div>
  );
}
