import { prisma } from "@/lib/db";
import { runMultiSourceDiscoverySync } from "@/lib/discovery/sync-engine";

const globalForScheduler = globalThis as unknown as {
  kokomiDiscoveryTimer?: ReturnType<typeof setInterval>;
  kokomiSyncInFlight?: boolean;
};

/**
 * Local in-process scheduler for scheduled periodic discovery checks.
 * Active ONLY while the local Next.js server process is running.
 */
export async function syncSchedulerFromConfig(): Promise<void> {
  if (globalForScheduler.kokomiDiscoveryTimer) {
    clearInterval(globalForScheduler.kokomiDiscoveryTimer);
    globalForScheduler.kokomiDiscoveryTimer = undefined;
  }

  const config = await prisma.discoveryConfig.findUnique({
    where: { id: "default" },
  });
  if (!config?.scheduleEnabled) return;

  const intervalMs = Math.max(15, config.intervalMinutes) * 60 * 1000;

  globalForScheduler.kokomiDiscoveryTimer = setInterval(() => {
    if (globalForScheduler.kokomiSyncInFlight) return;
    globalForScheduler.kokomiSyncInFlight = true;
    void runMultiSourceDiscoverySync({ force: false })
      .catch(() => {})
      .finally(() => {
        globalForScheduler.kokomiSyncInFlight = false;
      });
  }, intervalMs);
}
