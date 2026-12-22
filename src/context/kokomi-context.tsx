"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import {
  EMPTY_CANDIDATE_PROFILE,
  INITIAL_APPLICATIONS,
  INITIAL_OUTREACH,
  INITIAL_SAVED_JOB_IDS,
  INITIAL_SETTINGS,
} from "@/data/sample-data";
import type { DiscoveryDashboardPayload } from "@/lib/discovery/query-service";
import type { DiscoverySyncReport } from "@/lib/discovery/sync-engine";
import { generatePersonalizedEmail } from "@/lib/matching";
import type {
  ApplicationItem,
  ApplicationPrepPack,
  ApplicationStatus,
  CandidateProfile,
  ChatConversationDetail,
  ChatConversationSummary,
  DiscoveredOpportunity,
  EducationItem,
  EmailTone,
  ExperienceItem,
  JobListing,
  JobPreferences,
  OutreachDraft,
  ParserProvider,
  ProjectItem,
  RecruiterContact,
  SkillCategory,
  SkillProficiency,
  TrackedApplicationItem,
  TrackedApplicationStatus,
  WorkspaceSettings,
} from "@/types/kokomi";

interface ToastMessage {
  id: number;
  title: string;
  tone: "neutral" | "success" | "warning" | "danger";
}

interface PersistedWorkspace {
  savedJobIds: string[];
  applications: ApplicationItem[];
  outreach: OutreachDraft[];
  settings: WorkspaceSettings;
}

export interface ResumeUploadResult {
  profile: CandidateProfile;
  parserProvider: ParserProvider;
  aiConfigured: boolean;
  warnings: string[];
  pageCount: number;
  extractedCharacterCount: number;
}

interface AiConfigStatus {
  aiConfigured: boolean;
  configuredProvider: ParserProvider;
}

interface KokomiContextValue extends PersistedWorkspace {
  profile: CandidateProfile;
  profileLoaded: boolean;
  aiStatus: AiConfigStatus;
  discoveryData: DiscoveryDashboardPayload | null;
  discoveryLoaded: boolean;
  syncingDiscovery: boolean;
  reverifyingDiscovery: boolean;
  trackedApplications: TrackedApplicationItem[];
  trackedApplicationsLoaded: boolean;
  chatConversations: ChatConversationSummary[];
  activeConversation: ChatConversationDetail | null;
  chatThreadsLoaded: boolean;
  setActiveConversation: React.Dispatch<
    React.SetStateAction<ChatConversationDetail | null>
  >;
  refreshChatConversations: () => Promise<void>;
  createNewChat: (title?: string) => Promise<ChatConversationDetail | null>;
  selectChat: (id: string) => Promise<void>;
  deleteChat: (id: string) => Promise<void>;
  renameChat: (id: string, title: string) => Promise<boolean>;
  jobs: JobListing[];
  recruiters: RecruiterContact[];
  toast: ToastMessage | null;
  notify: (title: string, tone?: ToastMessage["tone"]) => void;
  refreshProfile: () => Promise<void>;
  refreshDiscovery: () => Promise<void>;
  refreshTrackedApplications: () => Promise<void>;
  runDiscoverySync: (sources?: string[]) => Promise<DiscoverySyncReport | null>;
  reverifyDiscovery: (jobId?: string) => Promise<void>;
  toggleSaveDiscoveredJob: (jobId: string) => Promise<void>;
  createTrackedApplication: (input: {
    discoveredJobId?: string;
    title?: string;
    company?: string;
    location?: string;
    applicationUrl?: string;
    status?: TrackedApplicationStatus;
    confirmSubmission?: boolean;
    deadline?: string | null;
    followUpDate?: string | null;
    notes?: string;
  }) => Promise<TrackedApplicationItem | null>;
  updateTrackedApplication: (
    id: string,
    patch: {
      status?: TrackedApplicationStatus;
      confirmSubmission?: boolean;
      deadline?: string | null;
      followUpDate?: string | null;
      followUpDone?: boolean;
      notes?: string;
      recruiterName?: string;
      recruiterEmail?: string;
      recruiterSource?: string;
    }
  ) => Promise<TrackedApplicationItem | null>;
  deleteTrackedApplication: (id: string) => Promise<void>;
  createDraftFromDiscoveredJob: (
    opp: DiscoveredOpportunity,
    prepPack: ApplicationPrepPack,
    recipient?: { email?: string; name?: string }
  ) => string;
  submitAnnouncementUrl: (input: {
    url: string;
    title?: string;
    company?: string;
    notes?: string;
    officialApplicationUrl?: string;
  }) => Promise<{ inspectionNotice?: string }>;
  addWatchlistCompany: (input: {
    name: string;
    careerUrl: string;
    atsProvider: "greenhouse" | "lever" | "ashby" | "amazon_jobs" | "company_career";
    atsBoardToken: string;
    programmes: string[];
    isFresherTarget: boolean;
  }) => Promise<void>;
  toggleWatchlistCompany: (id: string, enabled: boolean) => Promise<void>;
  removeWatchlistCompany: (id: string) => Promise<void>;
  toggleSourceEnabled: (id: string, enabled: boolean) => Promise<void>;
  updateDiscoverySchedule: (
    scheduleEnabled: boolean,
    intervalMinutes: number
  ) => Promise<void>;
  markAlertsRead: (id?: string) => Promise<void>;
  uploadResumeWithProgress: (
    file: File,
    onProgress?: (percent: number) => void
  ) => Promise<ResumeUploadResult>;
  deleteActiveResume: () => Promise<void>;
  savePersonalProfile: (
    patch: Partial<
      Pick<
        CandidateProfile,
        | "fullName"
        | "headline"
        | "email"
        | "phone"
        | "currentLocation"
        | "portfolioUrl"
        | "githubUrl"
        | "linkedinUrl"
        | "yearsExperience"
        | "identifiesAsFresher"
        | "experienceConfirmed"
        | "summary"
        | "personalConfirmed"
      >
    >
  ) => Promise<void>;
  confirmAllProfile: () => Promise<void>;
  addSkill: (input: {
    name: string;
    category?: SkillCategory;
    proficiency?: SkillProficiency | null;
    confirmed?: boolean;
  }) => Promise<void>;
  updateSkill: (
    id: string,
    patch: {
      name?: string;
      category?: SkillCategory;
      proficiency?: SkillProficiency | null;
      confirmed?: boolean;
    }
  ) => Promise<void>;
  deleteSkill: (id: string) => Promise<void>;
  addEducation: (
    input: Omit<EducationItem, "id" | "source">
  ) => Promise<void>;
  updateEducation: (
    id: string,
    patch: Partial<Omit<EducationItem, "id" | "source">>
  ) => Promise<void>;
  deleteEducation: (id: string) => Promise<void>;
  addExperience: (
    input: Omit<ExperienceItem, "id" | "source">
  ) => Promise<void>;
  updateExperience: (
    id: string,
    patch: Partial<Omit<ExperienceItem, "id" | "source">>
  ) => Promise<void>;
  deleteExperience: (id: string) => Promise<void>;
  addProject: (input: Omit<ProjectItem, "id" | "source">) => Promise<void>;
  updateProject: (
    id: string,
    patch: Partial<Omit<ProjectItem, "id" | "source">>
  ) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  saveJobPreferences: (prefs: JobPreferences) => Promise<void>;
  toggleSaveJob: (jobId: string) => void;
  addApplication: (jobId: string, status?: ApplicationStatus) => void;
  updateApplicationStatus: (appId: string, status: ApplicationStatus) => void;
  updateApplicationFollowUp: (appId: string, followUpDate: string) => void;
  toggleFollowUpDone: (appId: string) => void;
  updateApplicationNotes: (appId: string, notes: string) => void;
  createOrOpenDraft: (jobId: string, recruiterId?: string) => string;
  updateDraft: (
    draftId: string,
    patch: Partial<Pick<OutreachDraft, "subject" | "body" | "approved" | "tone" | "recipientEmail" | "recipientName">>
  ) => void;
  regenerateDraft: (draftId: string, tone: EmailTone) => void;
  markOutreachDraftSent: (draftId: string) => boolean;
  updateSettings: (patch: Partial<WorkspaceSettings>) => void;
  resetSampleWorkspace: () => void;
}

const STORAGE_KEY_PREFIX = "kokomi.workspace.v2.";

const DEFAULT_PERSISTED: PersistedWorkspace = {
  savedJobIds: [],
  applications: [],
  outreach: [],
  settings: INITIAL_SETTINGS,
};

let clientStoreReady = false;
let activeStorageKey: string | null = null;
let cachedStorageKey: string | null = null;
let cachedRaw: string | null = null;
let cachedSnapshot: PersistedWorkspace = DEFAULT_PERSISTED;
const listeners = new Set<() => void>();

function readWorkspaceSnapshot(): PersistedWorkspace {
  if (typeof window === "undefined" || !clientStoreReady || !activeStorageKey) {
    return DEFAULT_PERSISTED;
  }
  try {
    const raw = window.localStorage.getItem(activeStorageKey);
    if (!raw) {
      cachedStorageKey = activeStorageKey;
      cachedRaw = null;
      cachedSnapshot = DEFAULT_PERSISTED;
      return cachedSnapshot;
    }
    if (cachedStorageKey === activeStorageKey && raw === cachedRaw) {
      return cachedSnapshot;
    }
    const parsed = JSON.parse(raw) as Partial<PersistedWorkspace>;
    cachedStorageKey = activeStorageKey;
    cachedRaw = raw;
    cachedSnapshot = {
      savedJobIds: Array.isArray(parsed.savedJobIds)
        ? parsed.savedJobIds
        : [],
      applications: Array.isArray(parsed.applications)
        ? parsed.applications
        : [],
      outreach: Array.isArray(parsed.outreach)
        ? parsed.outreach
        : [],
      settings: parsed.settings ?? INITIAL_SETTINGS,
    };
    return cachedSnapshot;
  } catch {
    return DEFAULT_PERSISTED;
  }
}

function writeWorkspaceSnapshot(
  updater: (prev: PersistedWorkspace) => PersistedWorkspace
) {
  const prev = readWorkspaceSnapshot();
  const next = updater(prev);
  cachedSnapshot = next;
  cachedStorageKey = activeStorageKey;
  if (typeof window !== "undefined") {
    try {
      const serialized = JSON.stringify(next);
      cachedRaw = serialized;
      if (activeStorageKey) window.localStorage.setItem(activeStorageKey, serialized);
    } catch {
      // Ignore storage quota errors
    }
  }
  listeners.forEach((listener) => listener());
}

function subscribeWorkspace(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === activeStorageKey) listener();
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
    window.addEventListener("kokomi-theme-change", listener);
  }
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("kokomi-theme-change", listener);
    }
  };
}

function getServerWorkspaceSnapshot(): PersistedWorkspace {
  return DEFAULT_PERSISTED;
}

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

const KokomiContext = createContext<KokomiContextValue | null>(null);

export function KokomiProvider({ children }: { children: React.ReactNode }) {
  const workspace = useSyncExternalStore(
    subscribeWorkspace,
    readWorkspaceSnapshot,
    getServerWorkspaceSnapshot
  );

  const [profile, setProfile] = useState<CandidateProfile>(
    EMPTY_CANDIDATE_PROFILE
  );
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [aiStatus, setAiStatus] = useState<AiConfigStatus>({
    aiConfigured: false,
    configuredProvider: "heuristic-local",
  });
  const [discoveryData, setDiscoveryData] =
    useState<DiscoveryDashboardPayload | null>(null);
  const [discoveryLoaded, setDiscoveryLoaded] = useState(false);
  const [syncingDiscovery, setSyncingDiscovery] = useState(false);
  const [reverifyingDiscovery, setReverifyingDiscovery] = useState(false);
  const [trackedApplications, setTrackedApplications] = useState<
    TrackedApplicationItem[]
  >([]);
  const [trackedApplicationsLoaded, setTrackedApplicationsLoaded] =
    useState(false);
  const [chatConversations, setChatConversations] = useState<
    ChatConversationSummary[]
  >([]);
  const [activeConversation, setActiveConversation] =
    useState<ChatConversationDetail | null>(null);
  const [chatThreadsLoaded, setChatThreadsLoaded] = useState(false);

  const [jobs] = useState<JobListing[]>([]);
  const [recruiters] = useState<RecruiterContact[]>([]);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const { savedJobIds, applications, outreach, settings } = workspace;

  const notify = useCallback(
    (title: string, tone: ToastMessage["tone"] = "neutral") => {
      const id = Date.now();
      setToast({ id, title, tone });
      window.setTimeout(() => {
        setToast((current) => (current?.id === id ? null : current));
      }, 3400);
    },
    []
  );

  const refreshDiscovery = useCallback(async () => {
    try {
      const data = await apiJson<DiscoveryDashboardPayload>("/api/discovery", {
        cache: "no-store",
      });
      setDiscoveryData(data);
    } catch {
      // Keep previous discovery data if fetch fails transiently
    } finally {
      setDiscoveryLoaded(true);
    }
  }, []);

  const refreshTrackedApplications = useCallback(async () => {
    try {
      const data = await apiJson<{ applications: TrackedApplicationItem[] }>(
        "/api/applications",
        { cache: "no-store" }
      );
      if (Array.isArray(data.applications)) {
        setTrackedApplications(data.applications);
      }
    } catch {
      // Preserve current state on transient failure
    } finally {
      setTrackedApplicationsLoaded(true);
    }
  }, []);

  const refreshChatConversations = useCallback(async () => {
    try {
      const data = await apiJson<{ conversations?: ChatConversationSummary[] }>(
        "/api/chat/conversations",
        { cache: "no-store" }
      );
      if (Array.isArray(data.conversations)) {
        setChatConversations(data.conversations);
      }
    } catch {
      // keep existing conversations
    } finally {
      setChatThreadsLoaded(true);
    }
  }, []);

  const selectChat = useCallback(
    async (id: string) => {
      try {
        const res = await apiJson<{ conversation?: ChatConversationDetail }>(
          `/api/chat/conversations/${id}`,
          { cache: "no-store" }
        );
        if (res.conversation) {
          setActiveConversation(res.conversation);
        }
      } catch {
        notify("Could not load conversation", "danger");
      }
    },
    [notify]
  );

  const createNewChat = useCallback(
    async (title = "New job search"): Promise<ChatConversationDetail | null> => {
      if (activeConversation?.id.startsWith("draft-") && activeConversation.messages.length === 0) {
        return activeConversation;
      }
      const now = new Date().toISOString();
      const draft: ChatConversationDetail = {
        id: `draft-${crypto.randomUUID()}`,
        title,
        createdAt: now,
        updatedAt: now,
        context: { lastShownJobIds: [], focusedJobId: null, onboardingPending: false },
        messages: [],
      };
      setActiveConversation(draft);
      return draft;
    },
    [activeConversation]
  );

  const renameChat = useCallback(async (id: string, title: string) => {
    try {
      const res = await apiJson<{ conversation: ChatConversationDetail }>(`/api/chat/conversations/${id}`, {
        method: "PATCH", body: JSON.stringify({ title }),
      });
      setChatConversations((prev) => prev.map((chat) => chat.id === id ? { ...chat, title: res.conversation.title } : chat));
      setActiveConversation((prev) => prev?.id === id ? { ...prev, title: res.conversation.title } : prev);
      return true;
    } catch {
      notify("Could not rename conversation", "danger");
      return false;
    }
  }, [notify]);

  const deleteChat = useCallback(
    async (id: string) => {
      try {
        await apiJson(`/api/chat/conversations/${id}`, { method: "DELETE" });
        let nextIdToLoad: string | undefined;
        setChatConversations((prev) => {
          const remaining = prev.filter((c) => c.id !== id);
          if (activeConversation?.id === id) {
            nextIdToLoad = remaining[0]?.id;
          }
          return remaining;
        });
        if (activeConversation?.id === id) {
          if (nextIdToLoad) {
            void selectChat(nextIdToLoad);
          } else {
            setActiveConversation(null);
          }
        }
      } catch {
        notify("Failed to delete conversation", "danger");
      }
    },
    [activeConversation?.id, notify, selectChat]
  );

  const refreshProfile = useCallback(async () => {
    try {
      const data = await apiJson<{
        profile: CandidateProfile;
        aiStatus: AiConfigStatus;
      }>("/api/profile", { cache: "no-store" });
      setProfile(data.profile);
      if (data.aiStatus) setAiStatus(data.aiStatus);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to load profile from database",
        "danger"
      );
    } finally {
      setProfileLoaded(true);
    }
  }, [notify]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/profile", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/discovery", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/applications", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/chat/conversations", { cache: "no-store" }).then((r) => r.json()),
    ])
      .then(async ([profileRes, discRes, appsRes, chatRes]) => {
        if (!active) return;
        if (profileRes?.profile) {
          setProfile(profileRes.profile);
          const nextStorageKey = `${STORAGE_KEY_PREFIX}${profileRes.profile.id}`;
          if (activeStorageKey !== nextStorageKey) {
            activeStorageKey = nextStorageKey;
            cachedStorageKey = null;
            cachedRaw = null;
            cachedSnapshot = DEFAULT_PERSISTED;
          }
          clientStoreReady = true;
          listeners.forEach((listener) => listener());
        }
        if (profileRes?.aiStatus) setAiStatus(profileRes.aiStatus);
        if (discRes && Array.isArray(discRes.opportunities)) {
          setDiscoveryData(discRes as DiscoveryDashboardPayload);
        }
        if (appsRes && Array.isArray(appsRes.applications)) {
          setTrackedApplications(appsRes.applications as TrackedApplicationItem[]);
        }
        if (chatRes && Array.isArray(chatRes.conversations)) {
          const convList = chatRes.conversations as ChatConversationSummary[];
          setChatConversations(convList);
          if (convList[0]?.id) {
            const detailRes = await fetch(
              `/api/chat/conversations/${convList[0].id}`,
              { cache: "no-store" }
            ).then((r) => (r.ok ? r.json() : null)).catch(() => null);
            if (active && detailRes?.conversation) {
              setActiveConversation(detailRes.conversation as ChatConversationDetail);
            }
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!active) return;
        setProfileLoaded(true);
        setDiscoveryLoaded(true);
        setTrackedApplicationsLoaded(true);
        setChatThreadsLoaded(true);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia("(prefers-color-scheme: dark)");

    const applyTheme = () => {
      const shouldBeDark =
        settings.theme === "dark" ||
        (settings.theme === "system" && media.matches);
      root.classList.toggle("dark", shouldBeDark);
    };

    applyTheme();
    media.addEventListener("change", applyTheme);
    return () => media.removeEventListener("change", applyTheme);
  }, [settings.theme]);

  const runDiscoverySync = useCallback(
    async (sources?: string[]) => {
      setSyncingDiscovery(true);
      try {
        const res = await apiJson<{
          report: DiscoverySyncReport;
          workspace: DiscoveryDashboardPayload;
        }>("/api/discovery/sync", {
          method: "POST",
          body: JSON.stringify({ force: true, sources }),
        });
        setDiscoveryData(res.workspace);
        notify(
          `Synced ${res.report.sourcesChecked} sources (${res.report.retrievedCount} retrieved, ${res.report.createdCount} new)`,
          "success"
        );
        return res.report;
      } catch (err) {
        notify(
          err instanceof Error ? err.message : "Discovery sync failed",
          "danger"
        );
        return null;
      } finally {
        setSyncingDiscovery(false);
      }
    },
    [notify]
  );

  const reverifyDiscovery = useCallback(
    async (jobId?: string) => {
      setReverifyingDiscovery(true);
      try {
        const res = await apiJson<{ checkedCount: number }>(
          "/api/discovery/reverify",
          {
            method: "POST",
            body: JSON.stringify(jobId ? { jobId } : { limit: 10 }),
          }
        );
        await refreshDiscovery();
        notify(
          `Re-verified ${res.checkedCount} destination link${
            res.checkedCount === 1 ? "" : "s"
          }`,
          "success"
        );
      } catch (err) {
        notify(
          err instanceof Error ? err.message : "Destination re-verification failed",
          "danger"
        );
      } finally {
        setReverifyingDiscovery(false);
      }
    },
    [notify, refreshDiscovery]
  );

  const createTrackedApplication = useCallback(
    async (input: {
      discoveredJobId?: string;
      title?: string;
      company?: string;
      location?: string;
      applicationUrl?: string;
      status?: TrackedApplicationStatus;
      confirmSubmission?: boolean;
      deadline?: string | null;
      followUpDate?: string | null;
      notes?: string;
    }) => {
      try {
        const res = await apiJson<{
          application: TrackedApplicationItem;
          alreadyTracked?: boolean;
        }>("/api/applications", {
          method: "POST",
          body: JSON.stringify(input),
        });
        await refreshTrackedApplications();
        notify(
          res.alreadyTracked
            ? "Already in your Applications tracker"
            : "Added to Applications tracker in SQLite",
          "success"
        );
        return res.application;
      } catch (err) {
        notify(
          err instanceof Error ? err.message : "Could not track application",
          "danger"
        );
        return null;
      }
    },
    [notify, refreshTrackedApplications]
  );

  const updateTrackedApplication = useCallback(
    async (
      id: string,
      patch: {
        status?: TrackedApplicationStatus;
        confirmSubmission?: boolean;
        deadline?: string | null;
        followUpDate?: string | null;
        followUpDone?: boolean;
        notes?: string;
        recruiterName?: string;
        recruiterEmail?: string;
        recruiterSource?: string;
      }
    ) => {
      try {
        const res = await apiJson<{ application: TrackedApplicationItem }>(
          `/api/applications/${id}`,
          {
            method: "PATCH",
            body: JSON.stringify(patch),
          }
        );
        await refreshTrackedApplications();
        notify("Application updated in SQLite", "success");
        return res.application;
      } catch (err) {
        notify(
          err instanceof Error ? err.message : "Could not update application",
          "danger"
        );
        return null;
      }
    },
    [notify, refreshTrackedApplications]
  );

  const deleteTrackedApplication = useCallback(
    async (id: string) => {
      try {
        await apiJson(`/api/applications/${id}`, { method: "DELETE" });
        await refreshTrackedApplications();
        notify("Removed tracked application", "neutral");
      } catch (err) {
        notify(
          err instanceof Error ? err.message : "Could not delete application",
          "danger"
        );
      }
    },
    [notify, refreshTrackedApplications]
  );

  const createDraftFromDiscoveredJob = useCallback(
    (opp: DiscoveredOpportunity, prepPack: ApplicationPrepPack, recipient?: { email?: string; name?: string }) => {
      const id = `out-${Date.now()}`;
      const newDraft: OutreachDraft = {
        id,
        jobId: opp.id,
        recruiterId: prepPack.recruiterContacts[0]?.email || "",
        recipientEmail: recipient?.email || prepPack.recruiterContacts[0]?.email || "",
        recipientName: recipient?.name || prepPack.recruiterContacts[0]?.name || "",
        subject: prepPack.tailoredEmailSubject,
        body: prepPack.tailoredEmailBody,
        tone: "concise",
        approved: false,
        status: "draft",
        updatedAt: new Date().toISOString().slice(0, 10),
      };
      writeWorkspaceSnapshot((prev) => ({
        ...prev,
        outreach: [newDraft, ...prev.outreach],
      }));
      notify("Created personalized email draft for your review", "success");
      return id;
    },
    [notify]
  );

  const toggleSaveDiscoveredJob = useCallback(
    async (jobId: string) => {
      try {
        const res = await apiJson<{ id: string; isSaved: boolean; savedAt: string | null }>(
          `/api/discovery/jobs/${jobId}/save`,
          { method: "PATCH" }
        );
        await refreshDiscovery();
        notify(
          res.isSaved ? "Saved opportunity to database" : "Removed from saved jobs",
          res.isSaved ? "success" : "neutral"
        );
      } catch (err) {
        notify(
          err instanceof Error ? err.message : "Could not update saved status",
          "danger"
        );
      }
    },
    [notify, refreshDiscovery]
  );

  const submitAnnouncementUrl = useCallback(
    async (input: {
      url: string;
      title?: string;
      company?: string;
      notes?: string;
      officialApplicationUrl?: string;
    }) => {
      const res = await apiJson<{
        jobId: string;
        inspectionNotice?: string;
        workspace: DiscoveryDashboardPayload;
      }>("/api/discovery/submit-url", {
        method: "POST",
        body: JSON.stringify(input),
      });
      setDiscoveryData(res.workspace);
      notify("Saved submitted announcement for verification", "success");
      return { inspectionNotice: res.inspectionNotice };
    },
    [notify]
  );

  const addWatchlistCompany = useCallback(
    async (input: {
      name: string;
      careerUrl: string;
      atsProvider: "greenhouse" | "lever" | "ashby" | "amazon_jobs" | "company_career";
      atsBoardToken: string;
      programmes: string[];
      isFresherTarget: boolean;
    }) => {
      await apiJson("/api/discovery/watchlist", {
        method: "POST",
        body: JSON.stringify(input),
      });
      await refreshDiscovery();
      notify(`Added ${input.name} to watchlist`, "success");
    },
    [notify, refreshDiscovery]
  );

  const toggleWatchlistCompany = useCallback(
    async (id: string, enabled: boolean) => {
      await apiJson(`/api/discovery/watchlist/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ enabled }),
      });
      await refreshDiscovery();
      notify(enabled ? "Company monitoring enabled" : "Company monitoring paused", "neutral");
    },
    [notify, refreshDiscovery]
  );

  const removeWatchlistCompany = useCallback(
    async (id: string) => {
      await apiJson(`/api/discovery/watchlist/${id}`, {
        method: "DELETE",
      });
      await refreshDiscovery();
      notify("Removed company from watchlist", "neutral");
    },
    [notify, refreshDiscovery]
  );

  const toggleSourceEnabled = useCallback(
    async (id: string, enabled: boolean) => {
      await apiJson(`/api/discovery/sources/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ enabled }),
      });
      await refreshDiscovery();
      notify(enabled ? "Source enabled" : "Source paused", "neutral");
    },
    [notify, refreshDiscovery]
  );

  const updateDiscoverySchedule = useCallback(
    async (scheduleEnabled: boolean, intervalMinutes: number) => {
      await apiJson("/api/discovery/schedule", {
        method: "PUT",
        body: JSON.stringify({ scheduleEnabled, intervalMinutes }),
      });
      await refreshDiscovery();
      notify(
        scheduleEnabled
          ? `Local periodic checks set every ${intervalMinutes}m (while running)`
          : "Scheduled checks paused",
        "success"
      );
    },
    [notify, refreshDiscovery]
  );

  const markAlertsRead = useCallback(
    async (id?: string) => {
      await apiJson("/api/discovery/alerts", {
        method: "PATCH",
        body: JSON.stringify(id ? { id } : { markAllRead: true }),
      });
      await refreshDiscovery();
    },
    [refreshDiscovery]
  );

  const uploadResumeWithProgress = useCallback(
    (file: File, onProgress?: (percent: number) => void) => {
      return new Promise<ResumeUploadResult>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/api/resume/upload");

        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable && onProgress) {
            onProgress(Math.round((event.loaded / event.total) * 100));
          }
        };

        xhr.onload = () => {
          try {
            const payload = JSON.parse(xhr.responseText || "{}") as
              | (ResumeUploadResult & { error?: string })
              | { error?: string };
            if (xhr.status >= 200 && xhr.status < 300 && "profile" in payload) {
              setProfile(payload.profile);
              setAiStatus({
                aiConfigured: payload.aiConfigured,
                configuredProvider: payload.parserProvider,
              });
              void refreshDiscovery();
              resolve(payload);
            } else {
              reject(
                new Error(
                  payload.error ||
                    `Resume upload failed with status ${xhr.status}`
                )
              );
            }
          } catch {
            reject(new Error("Invalid response received from upload server."));
          }
        };

        xhr.onerror = () => {
          reject(new Error("Network error while uploading PDF resume."));
        };

        const formData = new FormData();
        formData.append("file", file);
        xhr.send(formData);
      });
    },
    [refreshDiscovery]
  );

  const deleteActiveResume = useCallback(async () => {
    await apiJson("/api/resume/file", { method: "DELETE" });
    await Promise.all([refreshProfile(), refreshDiscovery()]);
    notify("Removed stored PDF file", "neutral");
  }, [notify, refreshDiscovery, refreshProfile]);

  const savePersonalProfile = useCallback(
    async (
      patch: Partial<
        Pick<
          CandidateProfile,
          | "fullName"
          | "headline"
          | "email"
          | "phone"
          | "currentLocation"
          | "portfolioUrl"
          | "githubUrl"
          | "linkedinUrl"
          | "yearsExperience"
          | "identifiesAsFresher"
          | "experienceConfirmed"
          | "summary"
          | "personalConfirmed"
        >
      >
    ) => {
      const res = await apiJson<{ profile: CandidateProfile }>("/api/profile", {
        method: "PUT",
        body: JSON.stringify(patch),
      });
      setProfile(res.profile);
      await refreshDiscovery();
      notify("Personal information saved to database", "success");
    },
    [notify, refreshDiscovery]
  );

  const confirmAllProfile = useCallback(async () => {
    const res = await apiJson<{ profile: CandidateProfile }>(
      "/api/profile/confirm-all",
      { method: "POST" }
    );
    setProfile(res.profile);
    await refreshDiscovery();
    notify("All profile sections confirmed", "success");
  }, [notify, refreshDiscovery]);

  const addSkill = useCallback(
    async (input: {
      name: string;
      category?: SkillCategory;
      proficiency?: SkillProficiency | null;
      confirmed?: boolean;
    }) => {
      const res = await apiJson<{ profile: CandidateProfile }>(
        "/api/profile/skills",
        {
          method: "POST",
          body: JSON.stringify(input),
        }
      );
      setProfile(res.profile);
      void refreshDiscovery();
      notify(`Added "${input.name.trim()}"`, "success");
    },
    [notify, refreshDiscovery]
  );

  const updateSkill = useCallback(
    async (
      id: string,
      patch: {
        name?: string;
        category?: SkillCategory;
        proficiency?: SkillProficiency | null;
        confirmed?: boolean;
      }
    ) => {
      const res = await apiJson<{ profile: CandidateProfile }>(
        `/api/profile/skills/${id}`,
        {
          method: "PATCH",
          body: JSON.stringify(patch),
        }
      );
      setProfile(res.profile);
      void refreshDiscovery();
      notify("Skill updated", "success");
    },
    [notify, refreshDiscovery]
  );

  const deleteSkill = useCallback(
    async (id: string) => {
      const res = await apiJson<{ profile: CandidateProfile }>(
        `/api/profile/skills/${id}`,
        { method: "DELETE" }
      );
      setProfile(res.profile);
      void refreshDiscovery();
      notify("Skill removed", "neutral");
    },
    [notify, refreshDiscovery]
  );

  const addEducation = useCallback(
    async (input: Omit<EducationItem, "id" | "source">) => {
      const res = await apiJson<{ profile: CandidateProfile }>(
        "/api/profile/education",
        { method: "POST", body: JSON.stringify(input) }
      );
      setProfile(res.profile);
      void refreshDiscovery();
      notify("Education entry added", "success");
    },
    [notify, refreshDiscovery]
  );

  const updateEducation = useCallback(
    async (id: string, patch: Partial<Omit<EducationItem, "id" | "source">>) => {
      const res = await apiJson<{ profile: CandidateProfile }>(
        `/api/profile/education/${id}`,
        { method: "PATCH", body: JSON.stringify(patch) }
      );
      setProfile(res.profile);
      void refreshDiscovery();
      notify("Education entry updated", "success");
    },
    [notify, refreshDiscovery]
  );

  const deleteEducation = useCallback(
    async (id: string) => {
      const res = await apiJson<{ profile: CandidateProfile }>(
        `/api/profile/education/${id}`,
        { method: "DELETE" }
      );
      setProfile(res.profile);
      void refreshDiscovery();
      notify("Education entry removed", "neutral");
    },
    [notify, refreshDiscovery]
  );

  const addExperience = useCallback(
    async (input: Omit<ExperienceItem, "id" | "source">) => {
      const res = await apiJson<{ profile: CandidateProfile }>(
        "/api/profile/experience",
        { method: "POST", body: JSON.stringify(input) }
      );
      setProfile(res.profile);
      void refreshDiscovery();
      notify("Experience entry added", "success");
    },
    [notify, refreshDiscovery]
  );

  const updateExperience = useCallback(
    async (
      id: string,
      patch: Partial<Omit<ExperienceItem, "id" | "source">>
    ) => {
      const res = await apiJson<{ profile: CandidateProfile }>(
        `/api/profile/experience/${id}`,
        { method: "PATCH", body: JSON.stringify(patch) }
      );
      setProfile(res.profile);
      void refreshDiscovery();
      notify("Experience entry updated", "success");
    },
    [notify, refreshDiscovery]
  );

  const deleteExperience = useCallback(
    async (id: string) => {
      const res = await apiJson<{ profile: CandidateProfile }>(
        `/api/profile/experience/${id}`,
        { method: "DELETE" }
      );
      setProfile(res.profile);
      void refreshDiscovery();
      notify("Experience entry removed", "neutral");
    },
    [notify, refreshDiscovery]
  );

  const addProject = useCallback(
    async (input: Omit<ProjectItem, "id" | "source">) => {
      const res = await apiJson<{ profile: CandidateProfile }>(
        "/api/profile/projects",
        { method: "POST", body: JSON.stringify(input) }
      );
      setProfile(res.profile);
      notify("Project added", "success");
    },
    [notify]
  );

  const updateProject = useCallback(
    async (id: string, patch: Partial<Omit<ProjectItem, "id" | "source">>) => {
      const res = await apiJson<{ profile: CandidateProfile }>(
        `/api/profile/projects/${id}`,
        { method: "PATCH", body: JSON.stringify(patch) }
      );
      setProfile(res.profile);
      notify("Project updated", "success");
    },
    [notify]
  );

  const deleteProject = useCallback(
    async (id: string) => {
      const res = await apiJson<{ profile: CandidateProfile }>(
        `/api/profile/projects/${id}`,
        { method: "DELETE" }
      );
      setProfile(res.profile);
      notify("Project removed", "neutral");
    },
    [notify]
  );

  const saveJobPreferences = useCallback(
    async (prefs: JobPreferences) => {
      const res = await apiJson<{ profile: CandidateProfile }>(
        "/api/profile/preferences",
        { method: "PUT", body: JSON.stringify(prefs) }
      );
      setProfile(res.profile);
      void refreshDiscovery();
      notify("Job preferences saved", "success");
    },
    [notify, refreshDiscovery]
  );

  const toggleSaveJob = useCallback(
    (jobId: string) => {
      let added = false;
      writeWorkspaceSnapshot((prev) => {
        const exists = prev.savedJobIds.includes(jobId);
        added = !exists;
        return {
          ...prev,
          savedJobIds: exists
            ? prev.savedJobIds.filter((id) => id !== jobId)
            : [...prev.savedJobIds, jobId],
        };
      });
      notify(
        added ? "Saved job to your list" : "Removed from saved jobs",
        added ? "success" : "neutral"
      );
    },
    [notify]
  );

  const addApplication = useCallback(
    (jobId: string, status: ApplicationStatus = "Applied") => {
      const current = readWorkspaceSnapshot();
      if (current.applications.some((a) => a.jobId === jobId)) {
        notify("Already tracked in Applications", "neutral");
        return;
      }
      const today = new Date().toISOString().slice(0, 10);
      const followUpDate = new Date(
        Date.now() + current.settings.defaultFollowUpDays * 86400000
      )
        .toISOString()
        .slice(0, 10);

      const nextApp: ApplicationItem = {
        id: `app-${Date.now()}`,
        jobId,
        status,
        appliedAt: today,
        followUpDate,
        followUpDone: false,
        notes: "",
        history: [
          {
            id: `ev-${Date.now()}`,
            date: today,
            label: `Added to pipeline (${status})`,
          },
        ],
      };

      writeWorkspaceSnapshot((prev) => ({
        ...prev,
        applications: [nextApp, ...prev.applications],
      }));
      notify("Added role to Applications pipeline", "success");
    },
    [notify]
  );

  const updateApplicationStatus = useCallback(
    (appId: string, status: ApplicationStatus) => {
      const today = new Date().toISOString().slice(0, 10);
      writeWorkspaceSnapshot((prev) => ({
        ...prev,
        applications: prev.applications.map((app) =>
          app.id === appId
            ? {
                ...app,
                status,
                history: [
                  ...app.history,
                  {
                    id: `ev-${Date.now()}`,
                    date: today,
                    label: `Status moved to ${status}`,
                  },
                ],
              }
            : app
        ),
      }));
      notify(`Updated status to ${status}`, "success");
    },
    [notify]
  );

  const updateApplicationFollowUp = useCallback(
    (appId: string, followUpDate: string) => {
      writeWorkspaceSnapshot((prev) => ({
        ...prev,
        applications: prev.applications.map((app) =>
          app.id === appId
            ? { ...app, followUpDate, followUpDone: false }
            : app
        ),
      }));
      notify("Follow-up date updated", "neutral");
    },
    [notify]
  );

  const toggleFollowUpDone = useCallback(
    (appId: string) => {
      writeWorkspaceSnapshot((prev) => ({
        ...prev,
        applications: prev.applications.map((app) =>
          app.id === appId ? { ...app, followUpDone: !app.followUpDone } : app
        ),
      }));
      notify("Updated follow-up status", "success");
    },
    [notify]
  );

  const updateApplicationNotes = useCallback((appId: string, notes: string) => {
    writeWorkspaceSnapshot((prev) => ({
      ...prev,
      applications: prev.applications.map((app) =>
        app.id === appId ? { ...app, notes } : app
      ),
    }));
  }, []);

  const createOrOpenDraft = useCallback(
    (jobId: string, recruiterId?: string) => {
      const current = readWorkspaceSnapshot();
      const existing = current.outreach.find(
        (d) => d.jobId === jobId && d.status === "draft"
      );
      if (existing) return existing.id;

      const job = jobs.find((j) => j.id === jobId) ?? jobs[0];
      if (!job) {
        notify("Open a discovered job to create an outreach draft.", "warning");
        return "";
      }
      const targetRecruiterId = recruiterId ?? job.recruiterId;
      const recruiter = recruiters.find((r) => r.id === targetRecruiterId);
      const generated = generatePersonalizedEmail(
        job,
        recruiter,
        profile,
        "concise",
        current.settings.emailSignature
      );

      const id = `out-${Date.now()}`;
      const newDraft: OutreachDraft = {
        id,
        jobId: job.id,
        recruiterId: targetRecruiterId,
        recipientEmail: recruiter?.email || "",
        recipientName: recruiter?.name || "",
        subject: generated.subject,
        body: generated.body,
        tone: "concise",
        approved: false,
        status: "draft",
        updatedAt: new Date().toISOString().slice(0, 10),
      };

      writeWorkspaceSnapshot((prev) => ({
        ...prev,
        outreach: [newDraft, ...prev.outreach],
      }));
      notify("Generated personalized draft for review", "success");
      return id;
    },
    [jobs, notify, profile, recruiters]
  );

  const updateDraft = useCallback(
    (
      draftId: string,
      patch: Partial<
        Pick<OutreachDraft, "subject" | "body" | "approved" | "tone">
      >
    ) => {
      writeWorkspaceSnapshot((prev) => ({
        ...prev,
        outreach: prev.outreach.map((d) =>
          d.id === draftId
            ? {
                ...d,
                ...patch,
                updatedAt: new Date().toISOString().slice(0, 10),
              }
            : d
        ),
      }));
    },
    []
  );

  const regenerateDraft = useCallback(
    (draftId: string, tone: EmailTone) => {
      const current = readWorkspaceSnapshot();
      const target = current.outreach.find((d) => d.id === draftId);
      if (!target) return;
      const job = jobs.find((j) => j.id === target.jobId);
      if (!job) return;
      const recruiter = recruiters.find((r) => r.id === target.recruiterId);
      const generated = generatePersonalizedEmail(
        job,
        recruiter,
        profile,
        tone,
        current.settings.emailSignature
      );

      writeWorkspaceSnapshot((prev) => ({
        ...prev,
        outreach: prev.outreach.map((d) =>
          d.id === draftId
            ? {
                ...d,
                tone,
                subject: generated.subject,
                body: generated.body,
                approved: false,
                updatedAt: new Date().toISOString().slice(0, 10),
              }
            : d
        ),
      }));
      notify(`Refreshed draft in ${tone} tone — review before sending`, "neutral");
    },
    [jobs, notify, profile, recruiters]
  );

  const markOutreachDraftSent = useCallback(
    (draftId: string) => {
      const current = readWorkspaceSnapshot();
      const draft = current.outreach.find((d) => d.id === draftId);
      if (!draft || !draft.approved) {
        notify("Please confirm explicit approval before sending", "warning");
        return false;
      }

      const now = new Date();
      const stamp = `${now.toISOString().slice(0, 10)} ${now
        .toTimeString()
        .slice(0, 5)}`;

      writeWorkspaceSnapshot((prev) => ({
        ...prev,
        outreach: prev.outreach.map((d) =>
          d.id === draftId
            ? {
                ...d,
                status: "sent",
                sentAt: stamp,
                updatedAt: stamp.slice(0, 10),
              }
            : d
        ),
      }));

      notify("Email sent and added to this workspace’s sent history", "success");
      return true;
    },
    [notify]
  );

  const updateSettings = useCallback(
    (patch: Partial<WorkspaceSettings>) => {
      writeWorkspaceSnapshot((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }));
      notify("Workspace settings updated", "neutral");
    },
    [notify]
  );

  const resetSampleWorkspace = useCallback(() => {
    cachedRaw = null;
    cachedStorageKey = activeStorageKey;
    cachedSnapshot = { ...DEFAULT_PERSISTED, savedJobIds: INITIAL_SAVED_JOB_IDS, applications: INITIAL_APPLICATIONS, outreach: INITIAL_OUTREACH };
    if (typeof window !== "undefined") {
      try {
        if (activeStorageKey) window.localStorage.setItem(activeStorageKey, JSON.stringify(cachedSnapshot));
      } catch {
        // Ignore storage error
      }
    }
    listeners.forEach((listener) => listener());
    notify("Restored sample pipeline & outreach data", "neutral");
  }, [notify]);

  const value = useMemo<KokomiContextValue>(
    () => ({
      profile,
      profileLoaded,
      aiStatus,
      discoveryData,
      discoveryLoaded,
      syncingDiscovery,
      reverifyingDiscovery,
      trackedApplications,
      trackedApplicationsLoaded,
      chatConversations,
      activeConversation,
      chatThreadsLoaded,
      setActiveConversation,
      refreshChatConversations,
      createNewChat,
      selectChat,
      deleteChat,
      renameChat,
      jobs,
      recruiters,
      savedJobIds,
      applications,
      outreach,
      settings,
      toast,
      notify,
      refreshProfile,
      refreshDiscovery,
      refreshTrackedApplications,
      runDiscoverySync,
      reverifyDiscovery,
      toggleSaveDiscoveredJob,
      createTrackedApplication,
      updateTrackedApplication,
      deleteTrackedApplication,
      createDraftFromDiscoveredJob,
      submitAnnouncementUrl,
      addWatchlistCompany,
      toggleWatchlistCompany,
      removeWatchlistCompany,
      toggleSourceEnabled,
      updateDiscoverySchedule,
      markAlertsRead,
      uploadResumeWithProgress,
      deleteActiveResume,
      savePersonalProfile,
      confirmAllProfile,
      addSkill,
      updateSkill,
      deleteSkill,
      addEducation,
      updateEducation,
      deleteEducation,
      addExperience,
      updateExperience,
      deleteExperience,
      addProject,
      updateProject,
      deleteProject,
      saveJobPreferences,
      toggleSaveJob,
      addApplication,
      updateApplicationStatus,
      updateApplicationFollowUp,
      toggleFollowUpDone,
      updateApplicationNotes,
      createOrOpenDraft,
      updateDraft,
      regenerateDraft,
      markOutreachDraftSent,
      updateSettings,
      resetSampleWorkspace,
    }),
    [
      profile,
      profileLoaded,
      aiStatus,
      discoveryData,
      discoveryLoaded,
      syncingDiscovery,
      reverifyingDiscovery,
      trackedApplications,
      trackedApplicationsLoaded,
      chatConversations,
      activeConversation,
      chatThreadsLoaded,
      refreshChatConversations,
      createNewChat,
      selectChat,
      deleteChat,
      renameChat,
      jobs,
      recruiters,
      savedJobIds,
      applications,
      outreach,
      settings,
      toast,
      notify,
      refreshProfile,
      refreshDiscovery,
      refreshTrackedApplications,
      runDiscoverySync,
      reverifyDiscovery,
      toggleSaveDiscoveredJob,
      createTrackedApplication,
      updateTrackedApplication,
      deleteTrackedApplication,
      createDraftFromDiscoveredJob,
      submitAnnouncementUrl,
      addWatchlistCompany,
      toggleWatchlistCompany,
      removeWatchlistCompany,
      toggleSourceEnabled,
      updateDiscoverySchedule,
      markAlertsRead,
      uploadResumeWithProgress,
      deleteActiveResume,
      savePersonalProfile,
      confirmAllProfile,
      addSkill,
      updateSkill,
      deleteSkill,
      addEducation,
      updateEducation,
      deleteEducation,
      addExperience,
      updateExperience,
      deleteExperience,
      addProject,
      updateProject,
      deleteProject,
      saveJobPreferences,
      toggleSaveJob,
      addApplication,
      updateApplicationStatus,
      updateApplicationFollowUp,
      toggleFollowUpDone,
      updateApplicationNotes,
      createOrOpenDraft,
      updateDraft,
      regenerateDraft,
      markOutreachDraftSent,
      updateSettings,
      resetSampleWorkspace,
    ]
  );

  return (
    <KokomiContext.Provider value={value}>{children}</KokomiContext.Provider>
  );
}

export function useKokomi() {
  const ctx = useContext(KokomiContext);
  if (!ctx) {
    throw new Error("useKokomi must be used within KokomiProvider");
  }
  return ctx;
}
