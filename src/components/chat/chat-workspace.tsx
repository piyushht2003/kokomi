"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUp,
  Briefcase,
  ExternalLink,
  Link2,
  Loader2,
  Mail,
  Paperclip,
  SquarePen,
  Sparkles,
  Users,
  ClipboardList,
  X,
} from "lucide-react";
import { KokomiMark } from "@/components/brand/kokomi-logo";
import { ChatAttachmentsRenderer } from "@/components/chat/chat-attachments";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { useKokomi } from "@/context/kokomi-context";
import { validateLinkedInJobUrlSync } from "@/lib/linkedin/client-url-check";
import { formatCompactUrl } from "@/lib/url-display";
import type { ChatConversationDetail, ChatMessageItem } from "@/types/kokomi";

function renderFormattedInline(line: string): React.ReactNode[] {
  const parts = line.split(
    /(\[[^\]]+\]\((?:https?:\/\/|\/)[^)]+\)|\*\*[^*]+\*\*|`[^`]+`|https?:\/\/[^\s)<>]+)/g
  );
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[var(--fg-primary)]">
          {renderFormattedInline(part.slice(2, -2))}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="break-all [overflow-wrap:anywhere] rounded bg-[var(--bg-muted)] px-1 py-0.5 font-mono text-[11.5px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    const mdLink = part.match(/^\[([^\]]+)\]\(((?:https?:\/\/|\/)[^)]+)\)$/);
    if (mdLink) {
      const [, label, href] = mdLink;
      if (href.startsWith("/")) {
        return (
          <Link
            key={idx}
            href={href}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--border-rail)] bg-[var(--accent-soft)] px-1.5 py-0.5 align-baseline text-[11.5px] font-medium text-[var(--accent-soft-fg)] hover:underline"
          >
            {label}
          </Link>
        );
      }
      return (
        <a
          key={idx}
          href={href}
          target="_blank"
          rel="noreferrer"
          title={href}
          className="inline-flex max-w-full items-center gap-1 rounded-md border border-[var(--border-primary)] bg-[var(--bg-muted)] px-1.5 py-0.5 align-baseline font-mono text-[11.5px] font-medium text-[var(--accent-soft-fg)] hover:border-[var(--accent-primary)] hover:underline"
        >
          <span className="truncate">{label}</span>
          <ExternalLink className="h-3 w-3 shrink-0" />
        </a>
      );
    }
    if (/^https?:\/\//i.test(part)) {
      const cleaned = part.replace(/[.,;:!?]+$/, "");
      const trailing = part.slice(cleaned.length);
      return (
        <React.Fragment key={idx}>
          <a
            href={cleaned}
            target="_blank"
            rel="noreferrer"
            title={cleaned}
            className="inline-flex max-w-full items-center gap-1 rounded-md border border-[var(--border-primary)] bg-[var(--bg-muted)] px-1.5 py-0.5 align-baseline font-mono text-[11.5px] font-medium text-[var(--accent-soft-fg)] hover:border-[var(--accent-primary)] hover:underline"
          >
            <span className="truncate">{formatCompactUrl(cleaned)}</span>
            <ExternalLink className="h-3 w-3 shrink-0" />
          </a>
          {trailing}
        </React.Fragment>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function FormattedAssistantText({ text }: { text: string }) {
  const blocks = text.split(/\n\n+/);
  return (
    <div className="min-w-0 space-y-2.5 break-words [overflow-wrap:anywhere] text-sm leading-relaxed text-[var(--fg-primary)]">
      {blocks.map((block, bIdx) => {
        const lines = block.split(/\n/);
        const isBulletList = lines.every(
          (l) => l.trim().startsWith("- ") || l.trim().startsWith("• ")
        );
        if (isBulletList) {
          return (
            <ul
              key={bIdx}
              className="list-disc space-y-1 break-words [overflow-wrap:anywhere] pl-5 text-[var(--fg-secondary)]"
            >
              {lines.map((l, lIdx) => (
                <li key={lIdx} className="break-words [overflow-wrap:anywhere]">
                  {renderFormattedInline(l.replace(/^\s*[-•]\s+/, ""))}
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={bIdx} className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
            {lines.map((l, lIdx) => (
              <React.Fragment key={lIdx}>
                {lIdx > 0 && <br />}
                {renderFormattedInline(l)}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}

const STARTER_PROMPTS = [
  { text: "Find recruiters", icon: Users, prompt: "Find recruiters for this job." },
  { text: "Analyze job", icon: Briefcase, paste: true },
  { text: "Check eligibility", icon: Sparkles, prompt: "Am I eligible for this position?" },
  { text: "Draft outreach", icon: Mail, prompt: "Draft an outreach email for this role." },
  { text: "Track applications", icon: ClipboardList, href: "/applications" },
] as const;

export function ChatWorkspace() {
  const {
    profile,
    profileLoaded,
    activeConversation,
    setActiveConversation,
    createNewChat,
    refreshChatConversations,
    uploadResumeWithProgress,
    refreshDiscovery,
    refreshTrackedApplications,
    notify,
  } = useKokomi();

  const [composerText, setComposerText] = useState("");
  const [pasteBarOpen, setPasteBarOpen] = useState(false);
  const [pasteUrlInput, setPasteUrlInput] = useState("");
  const [pasteUrlError, setPasteUrlError] = useState<string | null>(null);
  const [capturedJob, setCapturedJob] = useState<{ url: string; title: string; company: string; description: string } | null>(null);

  const [uploadState, setUploadState] = useState<{
    active: boolean;
    fileName: string;
    percent: number;
    stage: string;
  } | null>(null);

  const [streamingReply, setStreamingReply] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeConversation?.messages.length, streamingReply]);

  useEffect(() => {
    const onCaptured = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== window.location.origin || event.data?.source !== "kokomi-job-capture-extension") return;
      const data = event.data.payload as Partial<{ url: string; title: string; company: string; description: string }> | undefined;
      if (!data || typeof data !== "object") return;
      if (typeof data.url !== "string" || typeof data.description !== "string" || !validateLinkedInJobUrlSync(data.url).valid) return;
      const title = typeof data.title === "string" ? data.title.slice(0, 240) : "";
      const company = typeof data.company === "string" ? data.company.slice(0, 240) : "";
      setCapturedJob({ url: data.url, title, company, description: data.description.slice(0, 20_000) });
      setPasteUrlInput(data.url);
      setPasteBarOpen(true);
      setComposerText(`Review this LinkedIn posting: ${title || "Job posting"}${company ? ` at ${company}` : ""}. Check the extracted details below and send to KOKOMI.`);
      notify("LinkedIn job details received. Send the message to analyze them.", "success");
    };
    window.addEventListener("message", onCaptured);
    return () => window.removeEventListener("message", onCaptured);
  }, [notify]);

  const sendTurn = useCallback(
    async (payload: {
      message: string;
      action?:
        | "message"
        | "paste_url"
        | "resume_attached"
        | "confirm_onboarding"
        | "find_recruiter"
        | "draft_email"
        | "interview_prep"
        | "track_application";
      url?: string;
      manualDescription?: string;
      screenshotBase64?: string;
      screenshotMimeType?: string;
      screenshotName?: string;
      jobTitle?: string;
      company?: string;
      locationHint?: string;
      posterName?: string;
      posterRole?: string;
      posterLinkedinUrl?: string;
      officialApplyUrl?: string;
      tone?: "concise" | "professional" | "short" | "warm";
      fileName?: string;
      jobId?: string;
      warnings?: string[];
    }) => {
      setChatError(null);
      setSending(true);
      setStreamingReply("");

      let conv = activeConversation;
      if (!conv) {
        conv = await createNewChat();
        if (!conv) {
          setSending(false);
          setStreamingReply(null);
          return;
        }
      }

      if (conv.id.startsWith("draft-")) {
        try {
          const response = await fetch("/api/chat/conversations", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title: payload.message.slice(0, 56) || "New job search" }),
          });
          const result = await response.json().catch(() => ({}));
          if (!response.ok || !result.conversation) {
            throw new Error(result.error || `Request failed (${response.status})`);
          }
          conv = result.conversation as ChatConversationDetail;
          setActiveConversation(conv);
        } catch (err) {
          const message = err instanceof Error ? err.message : "Could not start this conversation.";
          setStreamingReply(null);
          setSending(false);
          setChatError(message);
          notify(message, "danger");
          return;
        }
      }

      const tempUserMsg: ChatMessageItem = {
        id: `temp-u-${Date.now()}`,
        conversationId: conv.id,
        role: "user",
        content: payload.message,
        attachments: [],
        createdAt: new Date().toISOString(),
      };
      setActiveConversation((prev) =>
        prev ? { ...prev, messages: [...prev.messages, tempUserMsg] } : prev
      );

      try {
        const res = await fetch(
          `/api/chat/conversations/${conv.id}/message`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          }
        );

        if (!res.ok || !res.body) {
          const errJson = await res.json().catch(() => ({}));
          throw new Error(errJson.error || `Request failed (${res.status})`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const events = buffer.split("\n\n");
          buffer = events.pop() ?? "";

          for (const rawEvent of events) {
            const eventLine = rawEvent
              .split("\n")
              .find((l) => l.startsWith("event:"));
            const dataLine = rawEvent
              .split("\n")
              .find((l) => l.startsWith("data:"));
            if (!eventLine || !dataLine) continue;

            const evtName = eventLine.replace("event:", "").trim();
            const parsedData = JSON.parse(
              dataLine.replace("data:", "").trim()
            );

            if (evtName === "chunk" && typeof parsedData.delta === "string") {
              setStreamingReply((prev) => (prev ?? "") + parsedData.delta);
            } else if (evtName === "done" && parsedData.conversation) {
              setActiveConversation(
                parsedData.conversation as ChatConversationDetail
              );
              setStreamingReply(null);
              void refreshDiscovery();
              void refreshTrackedApplications();
              void refreshChatConversations();
            } else if (evtName === "error") {
              throw new Error(parsedData.error || "Assistant error");
            }
          }
        }
      } catch (err) {
        setStreamingReply(null);
        const msg =
          err instanceof Error ? err.message : "Failed to reach assistant";
        setChatError(msg);
        notify(msg, "danger");
      } finally {
        setSending(false);
      }
    },
    [
      activeConversation,
      createNewChat,
      notify,
      refreshChatConversations,
      refreshDiscovery,
      refreshTrackedApplications,
      setActiveConversation,
    ]
  );

  const handleComposerSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const msg = composerText.trim();
    if (!msg || sending) return;
    setComposerText("");
    if (capturedJob) {
      const job = capturedJob;
      setCapturedJob(null);
      await sendTurn({ message: msg, action: "paste_url", url: job.url, jobTitle: job.title, company: job.company, manualDescription: job.description });
      return;
    }
    await sendTurn({ message: msg });
  };

  const handlePasteUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pasteUrlInput.trim() || sending) return;
    const url = pasteUrlInput.trim();
    const check = validateLinkedInJobUrlSync(url);
    if (!check.valid) {
      setPasteUrlError(`${check.error} (${check.reason})`);
      return;
    }

    setPasteUrlError(null);
    setPasteBarOpen(false);
    setPasteUrlInput("");

    await sendTurn({
      message: `Investigate LinkedIn job (${formatCompactUrl(url)})`,
      action: "paste_url",
      url,
    });
  };

  const handleResumeFilePicked = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!/\.(pdf|docx)$/i.test(file.name)) {
      notify("Only PDF or DOCX resume files are supported.", "warning");
      return;
    }

    setUploadState({
      active: true,
      fileName: file.name,
      percent: 0,
      stage: "Uploading PDF...",
    });

    try {
      const result = await uploadResumeWithProgress(file, (pct) => {
        setUploadState({
          active: true,
          fileName: file.name,
          percent: pct,
          stage: pct >= 100 ? "Parsing resume..." : `Uploading ${pct}%`,
        });
      });

      setUploadState({
        active: false,
        fileName: file.name,
        percent: 100,
        stage: `Parsed ${result.pageCount} page(s)`,
      });

      await sendTurn({
        message: `Attached resume: ${file.name}`,
        action: "resume_attached",
        fileName: file.name,
        warnings: result.warnings,
      });
    } catch (err) {
      setUploadState(null);
      notify(
        err instanceof Error ? err.message : "PDF resume upload failed",
        "danger"
      );
    }
  };

  const messages = activeConversation?.messages ?? [];
  const isEmpty = messages.length === 0 && streamingReply === null;
  const profileConfirmedReady =
    profileLoaded &&
    profile.experienceConfirmed &&
    profile.skills.some((s) => s.confirmed);

  return (
    <div className={`chat-workspace flex h-full w-full min-w-0 flex-col overflow-x-hidden bg-transparent ${isEmpty ? "chat-empty-layout" : ""}`}>
      {/* Minimal Single Top Bar */}
      {!isEmpty && <header className="glass-toolbar flex h-14 shrink-0 items-center justify-between gap-2 px-4 sm:px-6">
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-[var(--fg-secondary)]">
          {activeConversation?.title || "New job search"}
        </span>

        <div className="flex items-center gap-2">
          <Link href="/resume" className="hidden sm:inline-flex">
            <Badge tone={profileConfirmedReady ? "success" : "warning"}>
              {profileConfirmedReady
                ? `${profile.fullName ? `${profile.fullName.split(" ")[0]} · ` : ""}Profile ready`
                : "Profile needs setup"}
            </Badge>
          </Link>
          <button
            type="button"
            onClick={() => void createNewChat()}
            title="Start new chat"
            className="glass-action inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium text-[var(--fg-primary)] transition-colors hover:border-[var(--border-strong)]"
          >
            <SquarePen className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">New chat</span>
          </button>
        </div>
      </header>}

      {/* Scrollable Centered Conversation Stream */}
      <div className={isEmpty ? "chat-welcome-area px-4 sm:px-6" : "flex-1 overflow-y-auto overflow-x-hidden px-4 py-4 sm:px-6"}>
        <div className={isEmpty ? "mx-auto w-full min-w-0 max-w-[760px]" : "mx-auto w-full min-w-0 max-w-3xl"}>
          {isEmpty ? (
            <div className="chat-welcome">
              <div className="workspace-eyebrow"><KokomiMark size={20} tone="auto" /> KOKOMI</div>
              <h1 className="chat-welcome-title">
                {profile.fullName ? `Welcome back, ${profile.fullName.trim().split(/\s+/)[0]}.` : "Hello, I’m KOKOMI."}
              </h1>
              <p className="chat-welcome-subtitle">What would you like to work on today?</p>
            </div>
          ) : (
            <div className="space-y-6 pb-4">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={
                    m.role === "user"
                      ? "flex justify-end"
                      : "flex items-start gap-3"
                  }
                >
                  {m.role === "assistant" && (
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--border-rail)] bg-[var(--accent-soft)]">
                      <KokomiMark size={16} tone="sakura" />
                    </div>
                  )}

                  <div
                    className={
                      m.role === "user"
                        ? "glass-tile min-w-0 max-w-[82%] break-words [overflow-wrap:anywhere] rounded-2xl border border-[var(--border-primary)] px-4 py-2.5 text-sm text-[var(--fg-primary)] shadow-[0_1px_2px_rgba(73,51,51,0.03)]"
                        : "min-w-0 flex-1"
                    }
                  >
                    {m.role === "user" ? (
                      <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                        {renderFormattedInline(m.content)}
                      </p>
                    ) : (
                      <>
                        <FormattedAssistantText text={m.content} />
                        <ChatAttachmentsRenderer
                          attachments={m.attachments}
                          handlers={{ onSendAction: sendTurn, busy: sending }}
                        />
                      </>
                    )}
                  </div>
                </div>
              ))}

              {streamingReply !== null && (
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--border-rail)] bg-[var(--accent-soft)]">
                    <KokomiMark size={16} tone="sakura" />
                  </div>
                  <div className="min-w-0 flex-1">
                    {streamingReply ? (
                      <FormattedAssistantText text={streamingReply} />
                    ) : (
                      <div className="inline-flex items-center gap-2 text-xs text-[var(--fg-secondary)]">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        KOKOMI is thinking…
                      </div>
                    )}
                  </div>
                </div>
              )}

              {chatError && (
                <Card className="border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3 text-xs text-[var(--status-danger-fg)]">
                  {chatError}
                </Card>
              )}

              <div ref={scrollEndRef} />
            </div>
          )}
        </div>
      </div>

      {/* Bottom Persistent Composer */}
      <div className={isEmpty ? "chat-welcome-composer shrink-0 px-4 sm:px-6" : "chat-composer-area shrink-0 px-4 pb-4 pt-2 sm:px-6"}>
        <div className={isEmpty ? "mx-auto w-full max-w-[760px] space-y-4" : "mx-auto w-full max-w-3xl space-y-2.5"}>
          {pasteBarOpen && (
            <Card className="space-y-2.5 p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--fg-primary)]">
                  Paste LinkedIn job URL to investigate
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPasteBarOpen(false);
                    setPasteUrlError(null);
                  }}
                  aria-label="Close paste job link panel"
                  className="rounded p-1 text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <form onSubmit={handlePasteUrlSubmit} className="space-y-2 text-xs">
                <input
                  type="url"
                  required
                  value={pasteUrlInput}
                  onChange={(e) => {
                    setPasteUrlInput(e.target.value);
                    if (pasteUrlError) setPasteUrlError(null);
                  }}
                  placeholder="https://www.linkedin.com/jobs/view/... or .../jobs/search/?currentJobId=..."
                  className="h-9 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 text-xs text-[var(--fg-primary)]"
                />
                {pasteUrlError && (
                  <p className="rounded-md border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--status-danger-fg)]">
                    {pasteUrlError}
                  </p>
                )}
                <p className="text-[11px] text-[var(--fg-secondary)]">
                  KOKOMI will read the posting and look for public company and recruiter contacts from the link.
                </p>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={sending}
                    className="rounded-lg bg-[var(--accent-primary)] px-3.5 py-1.5 text-xs font-medium text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
                  >
                    Investigate LinkedIn Job
                  </button>
                </div>
              </form>
            </Card>
          )}

          {uploadState && (
            <div className="flex items-center justify-between rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 py-2 text-xs">
              <div className="flex items-center gap-2">
                {uploadState.active ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--fg-primary)]" />
                ) : (
                  <Paperclip className="h-3.5 w-3.5 text-[var(--status-success-fg)]" />
                )}
                <span className="font-medium text-[var(--fg-primary)]">
                  {uploadState.fileName}
                </span>
                <span className="font-mono text-[11px] text-[var(--fg-secondary)]">
                  {uploadState.stage}
                </span>
              </div>
              {!uploadState.active && (
                <button
                  type="button"
                  onClick={() => setUploadState(null)}
                  aria-label="Dismiss attachment status"
                  className="text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={(e) => void handleResumeFilePicked(e)}
            className="hidden"
          />

          <form
            onSubmit={handleComposerSubmit}
            className="glass-composer rounded-2xl p-2.5"
          >
            <textarea
              ref={composerRef}
              rows={isEmpty ? 3 : 2}
              value={composerText}
              onChange={(e) => setComposerText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void handleComposerSubmit();
                }
              }}
              placeholder="Ask KOKOMI anything about your career..."
              aria-label="Message KOKOMI"
              className="chat-input w-full resize-none border-0 bg-transparent px-2 py-1 text-sm text-[var(--fg-primary)] placeholder:text-[var(--fg-secondary)]"
            />

            <div className="chat-composer-tools mt-2 flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPasteBarOpen((v) => !v)}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    pasteBarOpen
                      ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-fg)]"
                      : "glass-action border-[var(--border-primary)] text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <Link2 className="h-3.5 w-3.5 shrink-0" />
                  Paste job link
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={Boolean(uploadState?.active)}
                  className="glass-action inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium text-[var(--fg-primary)] transition-colors hover:border-[var(--border-strong)] disabled:opacity-50"
                >
                  <Paperclip className="h-3.5 w-3.5 shrink-0" />
                  Attach resume
                </button>
              </div>

              <button
                type="submit"
                disabled={sending || !composerText.trim()}
                aria-label="Send message"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-primary)] text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-40"
              >
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowUp className="h-4 w-4" />
                )}
              </button>
            </div>
          </form>
          {isEmpty && (
            <div className="workspace-actions" aria-label="Suggested actions">
              {STARTER_PROMPTS.map((prompt) => {
                const Icon = prompt.icon;
                if ("href" in prompt) return <Link key={prompt.text} href={prompt.href} className="chat-suggestion workspace-action"><Icon size={16} />{prompt.text}</Link>;
                return (
                  <button
                    key={prompt.text}
                    type="button"
                    disabled={sending}
                    onClick={() => {
                      if ("paste" in prompt) setPasteBarOpen(true);
                      else setComposerText(prompt.prompt);
                      composerRef.current?.focus();
                    }}
                    className="chat-suggestion workspace-action"
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--accent-soft-fg)]" />
                    {prompt.text}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
