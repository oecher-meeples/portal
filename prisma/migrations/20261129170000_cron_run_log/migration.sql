CREATE TABLE "cron_run_logs" (
    "id" TEXT NOT NULL,
    "jobName" TEXT NOT NULL,
    "runAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "summary" JSONB,
    "error" TEXT,

    CONSTRAINT "cron_run_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "cron_run_logs_jobName_runAt_idx" ON "cron_run_logs"("jobName", "runAt");
