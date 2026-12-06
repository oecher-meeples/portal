"use client";

import { Button } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page-container";
import { StaleDeploymentPrompt } from "@/components/ui/stale-deployment-notice";
import { isStaleDeploymentError } from "@/components/ui/stale-deployment";

/**
 * Fehlergrenze der App: Scheitert eine Server Action am veralteten Build
 * (#1104), bietet sie das Neuladen an statt einer technischen Meldung.
 */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <PageContainer>
      {isStaleDeploymentError(error) ? (
        <StaleDeploymentPrompt />
      ) : (
        <div className="flex flex-col items-start gap-3">
          <p className="text-sm">Da ist etwas schiefgelaufen.</p>
          <Button size="sm" variant="outline" onClick={reset}>
            Erneut versuchen
          </Button>
        </div>
      )}
    </PageContainer>
  );
}
