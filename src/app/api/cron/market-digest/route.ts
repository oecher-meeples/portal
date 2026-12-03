import { NextResponse } from "next/server";
import { sendMarketDigest } from "@/lib/newsletter/market-digest";
import { withCronRunLog } from "@/lib/utils/cron-run-log";
import { requireCronAuth } from "@/lib/utils/cron-auth";

export async function GET(request: Request) {
  const denied = requireCronAuth(request);
  if (denied) return denied;

  return NextResponse.json(
    await withCronRunLog("market-digest", sendMarketDigest),
  );
}
