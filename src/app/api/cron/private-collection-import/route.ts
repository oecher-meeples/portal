import { NextResponse } from "next/server";
import { processPrivateCollectionImportQueue } from "@/lib/ludothek/private-collection-import-queue";
import { withCronRunLog } from "@/lib/utils/cron-run-log";
import { requireCronAuth } from "@/lib/utils/cron-auth";

/** Fallback-Worker für die Import-Queue (#632): normalerweise startet
 * `after()` den Import direkt nach dem Klick; dieser Cron holt Jobs nach, die
 * durch Neustart/Absturz liegen geblieben sind. */
export async function GET(request: Request) {
  const denied = requireCronAuth(request);
  if (denied) return denied;
  return NextResponse.json(
    await withCronRunLog(
      "private-collection-import",
      processPrivateCollectionImportQueue,
    ),
  );
}
