import { useState, type ReactNode } from "react";
import { clearData, loadData, rawNotebook } from "@/lib/storage";
import Notebook from "./Notebook";

export default function StorageGuard({ children }: { children: ReactNode }) {
  const [valid] = useState(() => {
    try {
      loadData();
      return true;
    } catch {
      return false;
    }
  });
  const [downloaded, setDownloaded] = useState(false);
  const [error, setError] = useState("");
  if (valid) return children;
  return (
    <main className="p-4 max-w-2xl mx-auto font-hand space-y-4">
      <Notebook>
        <h1 className="text-2xl">Your notebook could not be opened</h1>
        <p>
          Check that browser storage is enabled. Your stored records have not
          been changed. Download the original data for repair before resetting.
          The raw copy may contain invalid records and is not a standard backup.
        </p>
        <button
          className="underline py-3"
          onClick={() => {
            try {
              const link = document.createElement("a");
              link.href = URL.createObjectURL(
                new Blob([JSON.stringify(rawNotebook(), null, 2)], {
                  type: "application/json",
                }),
              );
              link.download = "notebook-raw-recovery.json";
              link.click();
              setTimeout(() => URL.revokeObjectURL(link.href), 1000);
              setDownloaded(true);
            } catch {
              setError(
                "Storage unavailable. Check browser permissions and reload.",
              );
            }
          }}
        >
          Download original data
        </button>
        {downloaded && (
          <button
            className="underline text-red-700"
            onClick={() => {
              if (
                confirm(
                  "Check that you saved the original file. Permanently clear the notebook and recovery copy to start again?",
                )
              ) {
                clearData();
                location.assign("/settings");
              }
            }}
          >
            Reset and open backup settings
          </button>
        )}
        {error && <p role="alert">{error}</p>}
      </Notebook>
    </main>
  );
}
