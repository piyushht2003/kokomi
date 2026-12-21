import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaPg } from "@prisma/adapter-pg";
import { neonConfig } from "@neondatabase/serverless";
import WebSocket from "ws";

neonConfig.webSocketConstructor = WebSocket;

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function databaseAdapter() {
  const connectionString = process.env.DATABASE_URL ?? "";
  let local = false;
  try {
    local = ["localhost", "127.0.0.1", "[::1]"].includes(new URL(connectionString).hostname);
  } catch {
    // Prisma will report an invalid or missing connection string on use.
  }
  return local ? new PrismaPg({ connectionString }) : new PrismaNeon({ connectionString });
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter: databaseAdapter(),
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export const DEFAULT_PROFILE_ID = "default";

/**
 * Ensures the single local candidate profile row and job preferences row exist.
 */
export async function ensureCandidateProfile(userId?: string) {
  if (userId) {
    return prisma.candidateProfile.upsert({
      where: { userId },
      create: {
        userId,
        jobPreferences: { create: {} },
      },
      update: {},
      include: {
        resumes: { where: { isActive: true }, orderBy: { uploadedAt: "desc" }, take: 1 },
        skills: { orderBy: { createdAt: "asc" } },
        education: { orderBy: { createdAt: "asc" } },
        experience: { orderBy: { createdAt: "asc" } },
        projects: { orderBy: { createdAt: "asc" } },
        jobPreferences: true,
      },
    });
  }
  // Nested upserts can race when multiple pages initialize the profile at once.
  await prisma.candidateProfile.createMany({
    data: [{ id: DEFAULT_PROFILE_ID }],
    skipDuplicates: true,
  });
  await prisma.jobPreferences.createMany({
    data: [{ profileId: DEFAULT_PROFILE_ID }],
    skipDuplicates: true,
  });
  return prisma.candidateProfile.findUniqueOrThrow({
    where: { id: DEFAULT_PROFILE_ID },
    include: {
      resumes: {
        where: { isActive: true },
        orderBy: { uploadedAt: "desc" },
        take: 1,
      },
      skills: { orderBy: { createdAt: "asc" } },
      education: { orderBy: { createdAt: "asc" } },
      experience: { orderBy: { createdAt: "asc" } },
      projects: { orderBy: { createdAt: "asc" } },
      jobPreferences: true,
    },
  });
}
