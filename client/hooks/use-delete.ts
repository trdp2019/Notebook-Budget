import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { removeEntry, saveEntry, type Entry } from "@/lib/storage";
import { formatINR } from "@/lib/currency";

export function useDelete(refresh: () => void) {
  const generation = useRef(0);
  function reset() {
    generation.current++;
    toast.dismiss();
  }
  useEffect(() => {
    window.addEventListener("storage", reset);
    return () => window.removeEventListener("storage", reset);
  }, []);
  function remove(e: Entry) {
    try {
      const deleted = removeEntry(e.date.slice(0, 7), e.id);
      const version = generation.current;
      refresh();
      toast("Deleted " + deleted.category + " · " + formatINR(deleted.amount), {
        duration: 15000,
        action: {
          label: "Undo",
          onClick: () => {
            if (version !== generation.current) return;
            try {
              saveEntry(deleted);
              refresh();
            } catch {
              toast.error(
                "Could not restore the entry. Check storage or duplicate records.",
              );
            }
          },
        },
      });
    } catch (e) {
      toast.error(
        e instanceof Error && e.name === "Error"
          ? e.message
          : "Could not delete this entry. Reload and try again.",
      );
    }
  }
  return { remove, reset };
}
