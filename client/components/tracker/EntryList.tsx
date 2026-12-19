import { type Entry, type AppData, accountOf, paidIds } from "@/lib/storage";
import { Button } from "@/components/ui/button";
import { format, parseISO } from "date-fns";
import { Pencil, Trash2 } from "lucide-react";
import { formatINR } from "@/lib/currency";

interface Props {
  data: AppData;
  entries: Entry[];
  onEdit: (entry: Entry) => void;
  onDelete: (entry: Entry) => void;
}

export default function EntryList({ data, entries, onEdit, onDelete }: Props) {
  const paid = paidIds(data);
  return (
    <div>
      {entries.length === 0 && (
        <div className="py-6 text-center text-muted-foreground font-hand">
          Nothing here yet. Use the buttons above to add items.
        </div>
      )}
      {entries.map((e) => (
        <div
          key={e.id}
          className="entry-row grid grid-cols-12 items-center gap-1 sm:gap-2 py-1 font-hand"
        >
          <div className="col-span-2 text-sm opacity-80  z-10 whitespace-nowrap">
            {format(parseISO(e.date), "MMM d, yy")}
          </div>
          <div className="col-span-3 min-w-0 truncate">
            {e.category}
            <small className="block text-muted-foreground">
              {data.accounts.find((a) => a.id === accountOf(e))?.name}
            </small>
          </div>
          <div className="col-span-4 min-w-0 truncate">{e.note}</div>
          <div
            className={`col-span-2 text-right whitespace-nowrap ${e.type === "income" ? "text-emerald-600" : "text-rose-600"}`}
          >
            {formatINR(e.amount)}
            {e.planned && (
              <span className="ml-2 text-xs text-amber-600">
                {paid.has(e.id) ? "(settled)" : "(planned)"}
              </span>
            )}
          </div>
          <div className="col-span-1 flex justify-end gap-0.5 sm:gap-1">
            <Button
              size="icon"
              variant="ghost"
              onClick={() => onEdit(e)}
              aria-label="Edit"
              className="h-8 w-8 md:h-10 md:w-10"
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              onClick={() => onDelete(e)}
              aria-label="Delete"
              className="h-8 w-8 md:h-10 md:w-10"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}
