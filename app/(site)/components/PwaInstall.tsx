"use client";

import { useEffect, useState } from "react";

const DISMISS_KEY = "npx-pwa-dismissed";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function isStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    ("standalone" in window.navigator && Boolean((window.navigator as { standalone?: boolean }).standalone))
  );
}

function isIosSafari() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const safari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  return ios && safari;
}

export function PwaInstall() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const [iosHelp, setIosHelp] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      (async () => {
        try {
          let hadLegacyShopCache = false;
          if ("caches" in window) {
            hadLegacyShopCache = await window.caches.delete("nepatronix-app-v4");
          }
          const reg = await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
          await reg.update();
          if (hadLegacyShopCache && window.location.pathname.startsWith("/shop")) {
            window.location.reload();
          }
        } catch {
          /* ignore */
        }
      })();
    }

    if (isStandalone() || localStorage.getItem(DISMISS_KEY) === "1") return;

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
      window.setTimeout(() => setVisible(true), 2500);
    };
    const onInstalled = () => {
      setInstalled(true);
      setVisible(false);
      setDeferred(null);
    };

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);

    if (isIosSafari()) {
      window.setTimeout(() => setIosHelp(true), 3500);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  function dismiss() {
    localStorage.setItem(DISMISS_KEY, "1");
    setVisible(false);
    setIosHelp(false);
  }

  async function install() {
    if (!deferred) return;
    await deferred.prompt();
    const choice = await deferred.userChoice;
    if (choice.outcome === "accepted") setVisible(false);
    setDeferred(null);
  }

  if (installed || isStandalone()) return null;
  if (!visible && !iosHelp) return null;

  return (
    <div className="fixed inset-x-4 bottom-24 z-[90] sm:inset-x-auto sm:left-6 sm:bottom-6 sm:w-[22rem]">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_16px_50px_rgba(2,6,23,0.18)]">
        <div className="flex items-start gap-3">
          <img src="/icons/icon-192.png" alt="" className="h-12 w-12 rounded-xl border border-slate-100" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-[#020617]">Install Nepatronix</p>
            <p className="mt-0.5 text-xs leading-5 text-slate-500">
              {iosHelp && !deferred
                ? "Tap Share, then Add to Home Screen to download the app."
                : "Add this site to your home screen for faster shop and course access."}
            </p>
          </div>
          <button
            type="button"
            onClick={dismiss}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Dismiss install prompt"
          >
            ×
          </button>
        </div>
        <div className="mt-3 flex gap-2">
          {deferred ? (
            <button
              type="button"
              onClick={install}
              className="flex-1 rounded-xl bg-[#C1121F] px-3 py-2 text-sm font-semibold text-white hover:bg-[#a00f1a]"
            >
              Download app
            </button>
          ) : null}
          <button
            type="button"
            onClick={dismiss}
            className={`rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 ${deferred ? "" : "flex-1"}`}
          >
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}
