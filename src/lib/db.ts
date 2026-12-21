import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { neonConfig } from "@neondatabase/serverless";
import WebSocket from "ws";

neonConfig.webSocketConstructor = WebSocket;

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter: new PrismaNeon({ connectionString: process.env.DATABASE_URL ?? "" }),
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export const DEFAULT_PROFILE_ID = "default";

/**
 * Ensures the single local candidate profile row and job preferences row exist.
 */
export async function ensureCandidateProfile() {
  return prisma.candidateProfile.upsert({
    where: { id: DEFAULT_PROFILE_ID },
    update: {},
    create: {
      id: DEFAULT_PROFILE_ID,
      jobPreferences: {
        create: {},
      },
    },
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
