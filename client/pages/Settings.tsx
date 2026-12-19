import Offline from "@/components/Offline";
import { useDelete } from "@/hooks/use-delete";
import { exportCsv } from "@/lib/transactions";
import { useEffect, useState, useRef, useMemo } from "react";
import Notebook from "@/components/Notebook";
import Layout from "@/components/Layout";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  accountOf,
  getCategories,
  setCategories,
  loadData,
  restore,
  parseBackup,
  clearData,
  hasRecovery,
  recover,
  type AppData,
  type Entry,
} from "@/lib/storage";
import { Download, Upload, FileText, Pencil, Trash2 } from "lucide-react";
import { EntryModal } from "@/components/tracker/EntryModal";
import { format, parseISO } from "date-fns";
import { formatINR } from "@/lib/currency";

export default function Settings() {
  const [categories, setLocalCategories] = useState<string[]>(getCategories);
  const [newCategory, setNewCategory] = useState("");
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [version, setVersion] = useState(0);
  const { remove, reset } = useDelete(() => setVersion((v) => v + 1));
  const [logsOpen, setLogsOpen] = useState(false);
  const [editing, setEditing] = useState<Entry | null>(null);

  useEffect(() => {
    setLocalCategories(getCategories());
  }, []);

  const accounts = loadData().accounts;
  const allEntries = useMemo(() => {
    const data = loadData();
    const rows: (Entry & { monthKey: string })[] = [];
    for (const [mKey, month] of Object.entries(data.months)) {
      for (const e of month.entries) {
        rows.push({ ...e, monthKey: mKey });
      }
    }
    rows.sort((a, b) => b.date.localeCompare(a.date));
    return rows;
  }, [version]);

  const addCat = () => {
    const v = newCategory.trim();
    if (!v) return;
    const next = Array.from(new Set([...categories, v]));
    setLocalCategories(next);
    setCategories(next);
    setNewCategory("");
  };

  // Drag & Drop reordering
  const dragIndex = useRef<number | null>(null);
  const onDragStart = (idx: number) => (e: React.DragEvent) => {
    dragIndex.current = idx;
    e.dataTransfer.effectAllowed = "move";
  };
  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };
  const onDrop = (idx: number) => (e: React.DragEvent) => {
    e.preventDefault();
    const from = dragIndex.current;
    dragIndex.current = null;
    if (from == null || from === idx) return;
    const next = categories.slice();
    const [moved] = next.splice(from, 1);
    next.splice(idx, 0, moved);
    setLocalCategories(next);
    setCategories(next);
  };

  const removeCat = (c: string) => {
    const next = categories.filter((x) => x !== c);
    setLocalCategories(next);
    setCategories(next);
  };

  const exportData = () => {
    try {
      const data = loadData();
      const dataStr = JSON.stringify(data, null, 2);
      const dataBlob = new Blob([dataStr], { type: "application/json" });
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `notebook-budget-backup-${new Date().toISOString().split("T")[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setMessage({ type: "success", text: "Data exported successfully!" });
      setTimeout(() => setMessage(null), 3000);
    } catch (error) {
      setMessage({ type: "error", text: "Failed to export data" });
      setTimeout(() => setMessage(null), 3000);
    }
  };

  const [preview, setPreview] = useState<AppData | null>(null);
  const [legacyFile, setLegacyFile] = useState(false);
  const importData = async (file: File) => {
    setPreview(null);
    try {
      const raw = JSON.parse(await file.text());
      setPreview(parseBackup(raw));
      setLegacyFile(raw.version === undefined);
      setMessage(null);
    } catch {
      setMessage({ type: "error", text: "Invalid backup. No data changed." });
    }
  };
  function apply(action: () => void, text: string) {
    try {
      action();
      reset();
      setPreview(null);
      setEditing(null);
      setLocalCategories(getCategories());
      setVersion((v) => v + 1);
      setMessage({ type: "success", text });
    } catch {
      setMessage({
        type: "error",
        text: "Could not complete the operation. Check your backup and available storage.",
      });
    }
  }

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      importData(file);
    }
    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const clearAllData = () => {
    if (
      confirm(
        "Are you sure you want to clear all data? This action cannot be undone.",
      )
    ) {
      apply(clearData, "Notebook data cleared.");
    }
  };

  return (
    <Layout>
      <div className="space-y-6">
        <Offline />
        {message && (
          <Alert
            className={
              message.type === "error" ? "border-red-500" : "border-green-500"
            }
          >
            <AlertDescription className="font-hand">
              {message.text}
            </AlertDescription>
          </Alert>
        )}

        <Notebook>
          <h2 className="font-hand text-2xl mb-4">Categories</h2>
          <div className="flex gap-2 mb-4">
            <Input
              placeholder="Add category"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addCat()}
              className="bg-transparent border-none shadow-none focus:ring-0 font-hand"
            />
            <Button
              onClick={addCat}
              variant="link"
              className="font-hand text-blue-600 underline"
            >
              Add
            </Button>
          </div>
          <div className="flex flex-wrap gap-2" onDragOver={onDragOver}>
            {categories.map((c, idx) => (
              <Badge
                key={c}
                variant="secondary"
                className="font-hand text-base py-1 cursor-move max-w-full"
                draggable
                onDragStart={onDragStart(idx)}
                onDrop={onDrop(idx)}
              >
                {c}
                <button
                  className="ml-2 opacity-70 hover:opacity-100"
                  onClick={() => removeCat(c)}
                  aria-label={`Remove ${c}`}
                >
                  ×
                </button>
              </Badge>
            ))}
          </div>
        </Notebook>

        <Notebook>
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-hand text-2xl">Data Management</h2>
            <Button
              variant="link"
              className="font-hand text-blue-600 underline"
              onClick={() => setLogsOpen((o) => !o)}
            >
              Log
            </Button>
          </div>

          {logsOpen && (
            <div className="mb-6">
              <h3 className="font-hand text-lg font-semibold mb-3">
                All Entries
              </h3>
              {allEntries.length === 0 && (
                <div className="py-4 text-muted-foreground font-hand">
                  No entries yet.
                </div>
              )}
              {allEntries.length > 0 && (
                <div>
                  <div className="hidden xl:grid grid-cols-12 text-xs uppercase tracking-wider text-muted-foreground font-sans pb-2 mb-2">
                    <div className="col-span-2">Date</div>
                    <div className="col-span-2">Type</div>
                    <div className="col-span-2">Category</div>
                    <div className="col-span-3">Note</div>
                    <div className="col-span-2 text-right">Amount</div>
                    <div className="col-span-1" />
                  </div>
                  <div className="space-y-1">
                    {allEntries.map((e) => (
                      <div
                        key={e.id}
                        className="log-row grid grid-cols-12 items-center gap-2 py-1 font-hand"
                      >
                        <div className="col-span-2 whitespace-nowrap">
                          {format(parseISO(e.date), "MMM d, yyyy")}
                        </div>
                        <div className="col-span-2 capitalize whitespace-nowrap">
                          {e.type}
                          {e.planned ? " (plan)" : ""}
                        </div>
                        <div className="col-span-2 min-w-0 truncate">
                          {e.category} ·{" "}
                          {accounts.find((a) => a.id === accountOf(e))?.name}
                        </div>
                        <div className="col-span-3 min-w-0 truncate">
                          {e.note}
                        </div>
                        <div
                          className={`col-span-2 text-right whitespace-nowrap ${e.type === "income" ? "text-emerald-600" : "text-rose-600"}`}
                        >
                          {formatINR(e.amount)}
                        </div>
                        <div className="col-span-1 flex justify-end gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => setEditing(e)}
                            aria-label="Edit"
                            className="h-8 w-8 md:h-10 md:w-10"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => {
                              remove(e);
                            }}
                            aria-label="Delete"
                            className="h-8 w-8 md:h-10 md:w-10"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="space-y-4">
            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <h3 className="font-hand text-lg font-semibold mb-5">
                  Export Data
                </h3>
                <p className="text-sm text-muted-foreground font-hand">
                  Download all your data as a JSON file for backup or transfer.
                </p>
                <Button
                  onClick={exportData}
                  className="w-full font-hand text-blue-600 justify-start underline"
                  variant="link"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Export Data
                </Button>
                <Button
                  variant="link"
                  className="font-hand text-blue-700 underline"
                  disabled={!allEntries.length}
                  onClick={() => exportCsv(allEntries, "all-transactions")}
                >
                  Export all transactions as CSV
                </Button>
                <p className="font-hand text-sm">
                  CSV includes actual and planned entries for every month. Use
                  JSON to restore budgets and templates.
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="font-hand text-lg font-semibold mb-5">
                  Import Data
                </h3>
                <p className="text-sm text-muted-foreground font-hand">
                  Upload a previously exported JSON file to restore your data.
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <Button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full font-hand text-blue-600 justify-start underline"
                  variant="link"
                >
                  <Upload className="w-4 h-4 mr-2" />
                  Import Data
                </Button>
              </div>
            </div>

            {preview && (
              <div className="space-y-2 font-hand">
                <h3 className="text-xl">Review backup</h3>
                <p>
                  {Object.values(preview.months).reduce(
                    (n, m) => n + m.entries.length,
                    0,
                  )}{" "}
                  entries · {preview.accounts.length} accounts ·{" "}
                  {preview.transfers.length} transfers · {preview.goals.length}{" "}
                  goals · {Object.values(preview.budgets).flat().length} saved
                  budgets · {preview.templates.length} templates ·{" "}
                  {preview.settings.categories.length} categories
                </p>
                {legacyFile && (
                  <p>
                    Older backups omit manual budgets. Merge to keep existing
                    budgets.
                  </p>
                )}
                <p>
                  Merge keeps local accounts, transfers and goals with matching
                  IDs, local templates with matching names, local entries with
                  matching IDs and local budgets for the same month, type and
                  category. Replace removes all current records. A recovery copy
                  is saved before import.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    onClick={() =>
                      apply(() => restore(preview, true), "Backup merged.")
                    }
                  >
                    Merge
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      if (
                        confirm(
                          "Replace all current entries, budgets and categories?",
                        )
                      )
                        apply(() => restore(preview), "Backup restored.");
                    }}
                  >
                    Replace
                  </Button>
                  <Button variant="link" onClick={() => setPreview(null)}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}
            {hasRecovery() && (
              <Button
                variant="link"
                className="font-hand"
                onClick={() => {
                  if (
                    confirm("Replace current data with the previous snapshot?")
                  )
                    apply(recover, "Recovery complete.");
                }}
              >
                Restore previous snapshot
              </Button>
            )}
            <div className="border-t pt-4">
              <div className="space-y-2">
                <h3 className="font-hand text-lg font-semibold text-red-600 mb-5">
                  Danger Zone
                </h3>
                <p className="text-sm text-muted-foreground font-hand">
                  Clear notebook data and the recovery copy permanently. This
                  action cannot be undone.
                </p>
                <Button
                  onClick={clearAllData}
                  variant="link"
                  className="font-hand text-red-600 underline justify-start"
                >
                  <FileText className="w-4 h-4 mr-2" />
                  Clear All Data
                </Button>
              </div>
            </div>
          </div>
        </Notebook>
      </div>
      {editing && (
        <EntryModal
          type={editing.type}
          categories={categories}
          triggerLabel=""
          initial={editing}
          onClose={() => setEditing(null)}
          onSubmit={(next) => {
            setEditing(null);
            setVersion((v) => v + 1);
          }}
        />
      )}
    </Layout>
  );
}
