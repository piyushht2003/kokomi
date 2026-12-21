"use client";

import React, { Suspense, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bookmark,
  BriefcaseBusiness,
  ChevronDown,
  ChevronRight,
  FileText,
  House,
  Layers,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Settings,
  SquarePen,
  Sun,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { KokomiMark, KokomiWordmark } from "@/components/brand/kokomi-logo";
import { SakuraDecor } from "@/components/brand/sakura-decor";
import { useKokomi } from "@/context/kokomi-context";
import { signOut } from "next-auth/react";
import type { ChatConversationSummary } from "@/types/kokomi";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  count?: number;
}

const TOOL_PATHS = ["/contacts", "/outreach"];

function ConversationRow({ chat, selected, onOpen, onRename, onDelete }: {
  chat: ChatConversationSummary;
  selected: boolean;
  onOpen: () => void;
  onRename: (title: string) => Promise<boolean>;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [title, setTitle] = useState(chat.title);
  return (
    <>
      <div className={`group flex min-h-8 items-center gap-1 rounded-lg px-2.5 text-[12.5px] ${selected ? "bg-[var(--bg-rail-active)] text-[var(--accent-soft-fg)]" : "text-[var(--fg-secondary)] hover:bg-[var(--bg-rail-hover)]"}`}>
        {editing ? (
          <form className="flex min-w-0 flex-1 items-center gap-1" onSubmit={async (event) => {
            event.preventDefault();
            if (title.trim() && await onRename(title.trim())) setEditing(false);
          }}>
            <input autoFocus aria-label="Conversation title" maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} onKeyDown={(event) => { if (event.key === "Escape") setEditing(false); }} className="min-w-0 flex-1 rounded bg-[var(--bg-secondary)] px-1 py-1 text-[var(--fg-primary)]" />
            <button type="submit" disabled={!title.trim()} className="text-[var(--accent-soft-fg)]">Save</button>
            <button type="button" onClick={() => setEditing(false)} aria-label="Cancel rename"><X size={13} /></button>
          </form>
        ) : <>
          <button type="button" onClick={onOpen} className="min-w-0 flex-1 truncate py-1.5 text-left">{chat.title}</button>
          <button type="button" aria-label={`Rename ${chat.title}`} onClick={() => { setTitle(chat.title); setEditing(true); }} className="shrink-0 opacity-0 focus:opacity-100 group-hover:opacity-100"><Pencil size={12} /></button>
          <button type="button" aria-label={`Delete ${chat.title}`} onClick={() => setConfirmingDelete(true)} className="shrink-0 opacity-0 hover:text-[var(--status-danger-fg)] focus:opacity-100 group-hover:opacity-100"><Trash2 size={12} /></button>
        </>}
      </div>
      {confirmingDelete && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#21191d]/45 p-4 backdrop-blur-[3px]"
          onClick={() => setConfirmingDelete(false)}
          onKeyDown={(event) => { if (event.key === "Escape") setConfirmingDelete(false); }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={`delete-title-${chat.id}`}
            aria-describedby={`delete-copy-${chat.id}`}
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-[360px] rounded-[22px] border border-[var(--border-primary)] bg-[var(--bg-elevated)] p-5 text-[var(--fg-primary)] shadow-[0_24px_80px_rgba(36,20,26,0.24)] sm:p-6"
          >
            <div className="flex items-start gap-3.5">
              <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)]">
                <Trash2 size={17} strokeWidth={1.8} />
              </span>
              <div className="min-w-0 pt-0.5">
                <h2 id={`delete-title-${chat.id}`} className="text-[15px] font-semibold tracking-tight">Delete conversation?</h2>
                <p id={`delete-copy-${chat.id}`} className="mt-1.5 break-words text-[13px] leading-5 text-[var(--fg-secondary)]">
                  “{chat.title}” and its messages will be permanently removed.
                </p>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2.5 border-t border-[var(--border-primary)] pt-4">
              <button autoFocus type="button" onClick={() => setConfirmingDelete(false)} className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-primary)] px-4 py-2 text-[13px] font-medium text-[var(--fg-primary)] transition-colors hover:bg-[var(--bg-hover)]">Cancel</button>
              <button type="button" onClick={() => { setConfirmingDelete(false); onDelete(); }} className="rounded-xl bg-[var(--status-danger-fg)] px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:brightness-95">Delete</button>
            </div>
          </section>
        </div>,
        document.body
      )}
    </>
  );
}

function UnifiedSidebarContent({
  collapsed,
  onToggleCollapse,
  onCloseMobile,
}: {
  collapsed: boolean;
  onToggleCollapse?: () => void;
  onCloseMobile?: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    profile,
    discoveryData,
    trackedApplications,
    outreach,
    settings,
    updateSettings,
    chatConversations,
    activeConversation,
    chatThreadsLoaded,
    createNewChat,
    selectChat,
    deleteChat,
    renameChat,
  } = useKokomi();

  const isToolRouteActive = TOOL_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );
  const [toolsOpen, setToolsOpen] = useState(isToolRouteActive);

  const toggleThemeQuick = () => {
    updateSettings({
      theme: settings.theme === "dark" ? "light" : "dark",
    });
  };

  const activeAppsCount = trackedApplications.filter(
    (a) => a.status !== "Rejected"
  ).length;
  const savedDiscoveredCount = discoveryData?.counts.saved ?? 0;
  const draftsPendingCount = outreach.filter((d) => d.status === "draft").length;
  const unconfirmedItems =
    (!profile.personalConfirmed && Boolean(profile.fullName || profile.email)
      ? 1
      : 0) +
    profile.skills.filter((s) => !s.confirmed).length +
    profile.education.filter((e) => !e.confirmed).length +
    profile.experience.filter((e) => !e.confirmed).length +
    profile.projects.filter((p) => !p.confirmed).length;

  const primaryItems: NavItem[] = [
    { label: "Home", href: "/assistant", icon: House },
    { label: "Job Intelligence", href: "/discover", icon: BriefcaseBusiness },
    {
      label: "Resume Helper",
      href: "/resume",
      icon: FileText,
      count: unconfirmedItems || undefined,
    },
    { label: "Career Insights", href: "/overview", icon: LayoutDashboard },
    { label: "Saved Jobs", href: "/saved", icon: Bookmark, count: savedDiscoveredCount || undefined },
    {
      label: "Applications",
      href: "/applications",
      icon: Layers,
      count: activeAppsCount || undefined,
    },
  ];

  const toolItems: NavItem[] = [
    { label: "Recruiter Contacts", href: "/contacts", icon: Users },
    {
      label: "Email Outreach",
      href: "/outreach",
      icon: Mail,
      count: draftsPendingCount || undefined,
    },
  ];

  const isRouteActive = (href: string) => {
    if (href === "/assistant") return pathname === "/assistant";
    if (href === "/discover" && pathname.startsWith("/jobs/")) return true;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const handleNewChat = async () => {
    await createNewChat();
    onCloseMobile?.();
    if (pathname !== "/assistant") {
      router.push("/assistant");
    }
  };

  const handleSelectThread = async (id: string) => {
    await selectChat(id);
    onCloseMobile?.();
    if (pathname !== "/assistant") {
      router.push("/assistant");
    }
  };

  const initials =
    profile.fullName
      .split(" ")
      .filter(Boolean)
      .map((n) => n[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "KO";

  if (collapsed) {
    const slimLinks = [...primaryItems, toolItems[0], toolItems[1]];
    return (
      <div className="flex h-full flex-col items-center justify-between bg-[var(--bg-rail)] py-3 text-[var(--fg-primary)]">
        <div className="flex flex-col items-center gap-1.5">
          <Link
            href="/"
            title="kokomi."
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--fg-primary)] transition-colors hover:bg-[var(--bg-rail-hover)]"
          >
            <KokomiMark size={20} tone="auto" />
          </Link>

          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--fg-secondary)] transition-colors hover:bg-[var(--bg-rail-hover)] hover:text-[var(--fg-primary)]"
            >
              <PanelLeftOpen className="h-4 w-4" strokeWidth={1.75} />
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleNewChat()}
            title="New chat"
            aria-label="New chat"
            className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-rail)] bg-[var(--accent-soft)] text-[var(--accent-soft-fg)] shadow-[0_1px_1px_rgba(73,51,51,0.03)] transition-colors hover:bg-[var(--bg-rail-active)]"
          >
            <SquarePen className="h-4 w-4" strokeWidth={1.75} />
          </button>

          <div className="my-1.5 h-px w-6 bg-[var(--border-rail)]" />

          {slimLinks.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={item.label}
                aria-label={item.label}
                className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
                  active
                    ? "bg-[var(--bg-rail-active)] text-[var(--accent-soft-fg)] shadow-[0_1px_2px_rgba(73,51,51,0.04)] ring-1 ring-[var(--border-rail)]"
                    : "text-[var(--fg-secondary)] hover:bg-[var(--bg-rail-hover)] hover:text-[var(--fg-primary)]"
                }`}
              >
                <Icon className="h-4 w-4" strokeWidth={1.75} />
              </Link>
            );
          })}
        </div>

        <div className="flex flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={toggleThemeQuick}
            title={`Switch to ${settings.theme === "dark" ? "light" : "dark"} mode`}
            aria-label="Toggle color theme"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--fg-secondary)] transition-colors hover:bg-[var(--bg-rail-hover)] hover:text-[var(--fg-primary)]"
          >
            {settings.theme === "dark" ? (
              <Sun className="h-4 w-4" strokeWidth={1.75} />
            ) : (
              <Moon className="h-4 w-4" strokeWidth={1.75} />
            )}
          </button>

          <Link
            href="/settings"
            title="Settings"
            aria-label="Settings"
            className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
              isRouteActive("/settings")
                ? "bg-[var(--bg-rail-active)] text-[var(--fg-primary)] ring-1 ring-[var(--border-rail)]"
                : "text-[var(--fg-secondary)] hover:bg-[var(--bg-rail-hover)] hover:text-[var(--fg-primary)]"
            }`}
          >
            <Settings className="h-4 w-4" strokeWidth={1.75} />
          </Link>

          <Link
            href="/resume"
            title={profile.fullName || "Candidate Profile"}
            aria-label="Candidate Profile"
            className="mt-1 flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-rail)] bg-[var(--accent-soft)] font-mono text-[11px] font-semibold text-[var(--accent-soft-fg)] hover:border-[var(--border-strong)]"
          >
            {initials}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col justify-between bg-transparent text-[var(--fg-primary)]">
      {/* Top Bar */}
      <div className="flex h-14 shrink-0 items-center justify-between px-3.5">
        <Link
          href="/"
          onClick={onCloseMobile}
          className="inline-flex items-center rounded-md px-1 py-1"
        >
          <KokomiWordmark size="md" tone="auto" />
        </Link>

        {onCloseMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--fg-secondary)] transition-colors hover:bg-[var(--bg-rail-hover)] hover:text-[var(--fg-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--fg-secondary)] transition-colors hover:bg-[var(--bg-rail-hover)] hover:text-[var(--fg-primary)]"
            >
              <PanelLeftClose className="h-4 w-4" strokeWidth={1.75} />
            </button>
          )
        )}
      </div>

      {/* Primary Action + Core Navigation + Collapsible Tools + Recent Chats */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="shrink-0 px-2.5 pb-2.5">
          <button
            type="button"
            onClick={() => void handleNewChat()}
            className="flex h-9 w-full items-center gap-2 rounded-lg border border-[var(--border-rail)] bg-[var(--accent-soft)] px-3 text-[13px] font-medium text-[var(--fg-primary)] shadow-[0_1px_1px_rgba(73,51,51,0.03)] transition-colors hover:bg-[var(--bg-rail-active)]"
          >
            <SquarePen className="h-3.5 w-3.5 text-[var(--accent-soft-fg)]" />
            <span>New chat</span>
          </button>
        </div>

        <nav aria-label="Primary navigation" className="shrink-0 space-y-0.5 px-2.5">
          {primaryItems.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onCloseMobile}
                className={`flex h-10 items-center justify-between rounded-xl px-3 text-sm transition-colors ${
                  active
                    ? "bg-[var(--bg-rail-active)] font-medium text-[var(--accent-soft-fg)] shadow-[0_1px_2px_rgba(73,51,51,0.04)] ring-1 ring-[var(--border-rail)]"
                    : "text-[var(--fg-secondary)] hover:bg-[var(--bg-rail-hover)] hover:text-[var(--fg-primary)]"
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.count !== undefined && (
                  <span className="font-mono text-[11px] tabular-nums text-[var(--fg-muted)]">
                    {item.count}
                  </span>
                )}
              </Link>
            );
          })}

          {/* Subtle Collapsible Tools Group */}
          <div className="pt-2.5">
            <button
              type="button"
              onClick={() => setToolsOpen((v) => !v)}
              aria-expanded={toolsOpen}
              className="flex w-full items-center justify-between rounded-md px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.05em] text-[var(--fg-muted)] transition-colors hover:text-[var(--fg-secondary)]"
            >
              <span>Tools</span>
              {toolsOpen ? (
                <ChevronDown className="h-3 w-3" />
              ) : (
                <ChevronRight className="h-3 w-3" />
              )}
            </button>

            {toolsOpen && (
              <div className="mt-0.5 space-y-0.5">
                {toolItems.map((item) => {
                  const Icon = item.icon;
                  const active = isRouteActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onCloseMobile}
                      className={`flex h-8 items-center justify-between rounded-lg px-2.5 text-[12.5px] transition-colors ${
                        active
                          ? "bg-[var(--bg-rail-active)] font-medium text-[var(--accent-soft-fg)] shadow-[0_1px_2px_rgba(73,51,51,0.04)] ring-1 ring-[var(--border-rail)]"
                          : "text-[var(--fg-secondary)] hover:bg-[var(--bg-rail-hover)] hover:text-[var(--fg-primary)]"
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.count !== undefined && (
                        <span className="font-mono text-[11px] tabular-nums text-[var(--fg-muted)]">
                          {item.count}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </nav>

        {/* Integrated Recent Chats List (Zero duplicate second sidebar!) */}
        <div className="mt-3 flex min-h-0 flex-1 flex-col overflow-hidden px-2.5">
          <div className="px-2.5 pb-1 text-[11px] font-medium uppercase tracking-[0.05em] text-[var(--fg-muted)]">
            Recents
          </div>
          <div className="flex-1 space-y-0.5 overflow-y-auto pb-3">
            {!chatThreadsLoaded ? (
              <p className="px-2.5 py-2 text-[12px] text-[var(--fg-muted)]">
                Loading...
              </p>
            ) : chatConversations.length === 0 ? (
              <p className="px-2.5 py-2 text-[12px] text-[var(--fg-muted)]">
                No conversations yet
              </p>
            ) : (
              chatConversations.map((c) => {
                const isSelected =
                  pathname === "/assistant" && activeConversation?.id === c.id;
                return <ConversationRow key={c.id} chat={c} selected={isSelected}
                  onOpen={() => void handleSelectThread(c.id)}
                  onRename={(title) => renameChat(c.id, title)}
                  onDelete={() => void deleteChat(c.id)} />;
              })
            )}
          </div>
        </div>
      </div>

      {/* Ultra-Clean Profile + Settings Footer Row */}
      <div className="shrink-0 border-t border-[var(--border-rail)] px-2.5 py-2.5">
        <div className="flex items-center justify-between gap-1.5 rounded-lg px-1.5 py-1">
          <Link
            href="/resume"
            onClick={onCloseMobile}
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md py-0.5 transition-colors hover:opacity-80"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--border-rail)] bg-[var(--accent-soft)] font-mono text-[11px] font-semibold text-[var(--accent-soft-fg)]">
              {initials}
            </span>
            <span className="truncate text-[12.5px] font-medium text-[var(--fg-primary)]">
              {profile.fullName || "Candidate Profile"}
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={toggleThemeQuick}
              aria-label="Toggle color theme"
              title={`Switch to ${settings.theme === "dark" ? "light" : "dark"} mode`}
              className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--fg-secondary)] transition-colors hover:bg-[var(--bg-rail-hover)] hover:text-[var(--fg-primary)]"
            >
              {settings.theme === "dark" ? (
                <Sun className="h-3.5 w-3.5" strokeWidth={1.75} />
              ) : (
                <Moon className="h-3.5 w-3.5" strokeWidth={1.75} />
              )}
            </button>
            <Link
              href="/settings"
              onClick={onCloseMobile}
              aria-label="Settings"
              title="Settings"
              className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
                isRouteActive("/settings")
                  ? "bg-[var(--bg-rail-active)] text-[var(--fg-primary)]"
                  : "text-[var(--fg-secondary)] hover:bg-[var(--bg-rail-hover)] hover:text-[var(--fg-primary)]"
              }`}
            >
              <Settings className="h-3.5 w-3.5" strokeWidth={1.75} />
            </Link>
            <button type="button" onClick={() => void signOut({ callbackUrl: "/login" })} aria-label="Sign out" title="Sign out" className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--fg-secondary)] transition-colors hover:bg-[var(--bg-rail-hover)] hover:text-[var(--fg-primary)]">
              <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SidebarNavFallback({ collapsed }: { collapsed: boolean }) {
  return (
    <div
      className={`h-full bg-[var(--bg-rail)] ${
        collapsed ? "w-[60px]" : "w-[248px]"
      }`}
    />
  );
}

function MainWorkspaceFrame({
  collapsed,
  children,
}: {
  collapsed: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const leftPad = collapsed ? "lg:pl-[60px]" : "lg:pl-[248px]";

  if (pathname === "/assistant") {
    return (
      <main className={`relative z-10 min-w-0 transition-[padding] duration-200 ease-out ${leftPad}`}>
        <SakuraDecor collapsed={collapsed} />
        <div className="relative z-10 h-[calc(100dvh-56px)] w-full min-w-0 lg:h-dvh">{children}</div>
      </main>
    );
  }
  return (
    <main className={`relative z-10 min-w-0 transition-[padding] duration-200 ease-out ${leftPad}`}>
      <SakuraDecor subtle collapsed={collapsed} />
      <div className="relative z-10 mx-auto w-full min-w-0 max-w-[1160px] px-4 py-6 sm:px-8 sm:py-8 lg:px-10 lg:py-10">
        {children}
      </div>
    </main>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { profile, settings, updateSettings, toast } = useKokomi();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => { if (desktop.matches) setMobileMenuOpen(false); };
    desktop.addEventListener("change", closeOnDesktop);
    return () => {
      document.body.style.overflow = previousOverflow;
      desktop.removeEventListener("change", closeOnDesktop);
    };
  }, [mobileMenuOpen]);

  const toggleThemeQuick = () => {
    updateSettings({
      theme: settings.theme === "dark" ? "light" : "dark",
    });
  };

  const initials =
    profile.fullName
      .split(" ")
      .filter(Boolean)
      .map((n) => n[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "KO";

  return (
    <div className="kokomi-canvas relative min-h-screen overflow-x-clip text-[var(--fg-primary)]">
      {/* Desktop Unified Collapsible Sidebar */}
      <aside
        className={`glass-sidebar fixed inset-y-0 left-0 z-30 hidden border-r border-[var(--border-rail)] transition-[width] duration-200 ease-out lg:block ${
          desktopCollapsed ? "w-[60px]" : "w-[248px]"
        }`}
      >
        <Suspense fallback={<SidebarNavFallback collapsed={desktopCollapsed} />}>
          <UnifiedSidebarContent
            collapsed={desktopCollapsed}
            onToggleCollapse={() => setDesktopCollapsed((c) => !c)}
          />
        </Suspense>
      </aside>

      {/* Mobile & Tablet Clean Header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between glass-toolbar border-b border-[var(--border-rail)] px-4 text-[var(--fg-primary)] lg:hidden">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-rail)] bg-[var(--bg-rail-active)] text-[var(--fg-primary)] transition-colors hover:border-[var(--border-strong)]"
          >
            <Menu className="h-4 w-4" />
          </button>
          <Link href="/" className="inline-flex items-center">
            <KokomiWordmark size="sm" tone="auto" />
          </Link>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleThemeQuick}
            aria-label="Toggle color theme"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--fg-secondary)] hover:bg-[var(--bg-rail-hover)] hover:text-[var(--fg-primary)]"
          >
            {settings.theme === "dark" ? (
              <Sun className="h-3.5 w-3.5" />
            ) : (
              <Moon className="h-3.5 w-3.5" />
            )}
          </button>
          <Link
            href="/resume"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-rail)] bg-[var(--accent-soft)] font-mono text-[11px] font-semibold text-[var(--accent-soft-fg)]"
          >
            {initials}
          </Link>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-black/25 transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="mobile-nav-panel relative z-10 h-full w-[272px] max-w-[85vw] border-r border-[var(--border-rail)] shadow-xl">
            <Suspense fallback={<SidebarNavFallback collapsed={false} />}>
              <UnifiedSidebarContent
                collapsed={false}
                onCloseMobile={() => setMobileMenuOpen(false)}
              />
            </Suspense>
          </div>
        </div>
      )}

      {/* Main Content Workspace */}
      <Suspense
        fallback={
          <main
            className={desktopCollapsed ? "lg:pl-[60px]" : "lg:pl-[248px]"}
          >
            <div className="mx-auto w-full max-w-[1160px] px-4 py-6 sm:px-8 sm:py-8 lg:px-10 lg:py-10">
              {children}
            </div>
          </main>
        }
      >
        <MainWorkspaceFrame collapsed={desktopCollapsed}>
          {children}
        </MainWorkspaceFrame>
      </Suspense>

      {/* Quiet Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-sidebar)] px-4 py-2.5 text-xs font-medium text-[var(--fg-on-dark)] shadow-sm"
        >
          <span
            className={`h-2 w-2 rounded-full ${
              toast.tone === "success"
                ? "bg-[#67C18C]"
                : toast.tone === "warning"
                  ? "bg-[#E0AE5B]"
                  : toast.tone === "danger"
                    ? "bg-[#E57A75]"
                    : "bg-[#A19F99]"
            }`}
          />
          <span>{toast.title}</span>
        </div>
      )}
    </div>
  );
}
