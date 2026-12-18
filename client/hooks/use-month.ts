import { useState } from "react";
import { getMonthKey } from "@/lib/storage";
const key = "notebook-selected-month";
export function useMonth() {
  const [value, setValue] = useState(
    () => sessionStorage.getItem(key) || getMonthKey(),
  );
  return [
    value,
    (next: string) => {
      sessionStorage.setItem(key, next);
      setValue(next);
    },
  ] as const;
}
