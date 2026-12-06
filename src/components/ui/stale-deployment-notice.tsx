"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  STALE_DEPLOYMENT_EVENT,
  isStaleDeploymentError,
} from "@/components/ui/stale-deployment";

/** „Webseiten-Update erforderlich“ samt Knopf zum Neuladen (#1104). */
export function StaleDeploymentPrompt() {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p className="text-sm font-medium">Webseiten-Update erforderlich.</p>
      <Button size="sm" onClick={() => window.location.reload()}>
        <RefreshCw /> Seite aktualisieren
      </Button>
    </div>
  );
}

/**
 * Globaler Hinweis im Root-Layout (#1104): geht auf, sobald eine Server Action
 * am veralteten Build scheitert — gemeldet von `useAction()` oder als nicht
 * abgefangener Fehler einer direkt aufgerufenen Action.
 */
export function StaleDeploymentNotice() {
  const [stale, setStale] = useState(false);

  useEffect(() => {
    const show = () => setStale(true);
    const onRejection = (event: PromiseRejectionEvent) => {
      if (!isStaleDeploymentError(event.reason)) return;
      event.preventDefault();
      show();
    };
    window.addEventListener(STALE_DEPLOYMENT_EVENT, show);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener(STALE_DEPLOYMENT_EVENT, show);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  if (!stale) return null;
  return (
    <div
      role="alert"
      className="bg-card fixed inset-x-4 bottom-20 z-50 mx-auto max-w-md rounded-lg border p-4 shadow-lg md:bottom-6"
    >
      <StaleDeploymentPrompt />
    </div>
  );
}
