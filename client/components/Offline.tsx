import { useEffect, useState } from "react";
import Notebook from "./Notebook";

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}
let invitation: InstallEvent | null = null;
let status =
  "Offline installation needs a production build on HTTPS or localhost.";
function notify() {
  window.dispatchEvent(new Event("notebook-install"));
}
function report(text: string) {
  status = text;
  notify();
}
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  invitation = e as InstallEvent;
  notify();
});
window.addEventListener("appinstalled", () => {
  invitation = null;
  notify();
});
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  status = "Preparing offline access…";
  navigator.serviceWorker
    .register("/sw.js", { updateViaCache: "none" })
    .then((reg) => {
      const watch = () => {
        const worker = reg.installing;
        worker?.addEventListener("statechange", () => {
          if (worker.state === "redundant" && !reg.active)
            report("Offline setup failed. Reconnect and reload.");
          if (worker.state === "installed" && reg.active)
            report("Update ready. Close all notebook windows and reopen.");
        });
      };
      watch();
      reg.addEventListener("updatefound", watch);
      return navigator.serviceWorker.ready;
    })
    .then((reg) =>
      report(
        reg.waiting
          ? "Update ready. Close all notebook windows and reopen."
          : "Ready for offline use.",
      ),
    )
    .catch(() => report("Offline setup failed. Reconnect and reload."));
}
export default function Offline() {
  const [, refresh] = useState(0);
  useEffect(() => {
    const update = () => refresh((v) => v + 1);
    window.addEventListener("notebook-install", update);
    return () => window.removeEventListener("notebook-install", update);
  }, []);
  return (
    <Notebook innerClassName="font-hand">
      <h2 className="text-2xl mb-2">Install Notebook Budget</h2>
      <p role="status">{status}</p>
      {invitation ? (
        <button
          className="ink-action"
          onClick={async () => {
            const event = invitation;
            if (!event) return;
            invitation = null;
            notify();
            try {
              await event.prompt();
              await event.userChoice;
            } catch {
              notify();
            }
          }}
        >
          Install app
        </button>
      ) : (
        !matchMedia("(display-mode: standalone)").matches && (
          <p>
            Use your browser’s Install option, or Share → Add to Home Screen in
            Safari.
          </p>
        )
      )}
      <p>
        Records stay in this browser or installed app. Export a JSON backup
        before switching devices or clearing site data.
      </p>
    </Notebook>
  );
}
