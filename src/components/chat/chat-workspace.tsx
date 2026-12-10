"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUp,
  Link2,
  Loader2,
  Paperclip,
  SquarePen,
  X,
} from "lucide-react";
import { KokomiMark } from "@/components/brand/kokomi-logo";
import { ChatAttachmentsRenderer } from "@/components/chat/chat-attachments";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { useKokomi } from "@/context/kokomi-context";
import type { ChatConversationDetail, ChatMessageItem } from "@/types/kokomi";

function renderFormattedInline(line: string): React.ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[var(--fg-primary)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-[var(--bg-muted)] px-1 py-0.5 font-mono text-[11.5px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function FormattedAssistantText({ text }: { text: string }) {
  const blocks = text.split(/\n\n+/);
  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-[var(--fg-primary)]">
      {blocks.map((block, bIdx) => {
        const lines = block.split(/\n/);
        const isBulletList = lines.every(
          (l) => l.trim().startsWith("- ") || l.trim().startsWith("• ")
        );
        if (isBulletList) {
          return (
            <ul
              key={bIdx}
              className="list-disc space-y-1 pl-5 text-[var(--fg-secondary)]"
            >
              {lines.map((l, lIdx) => (
                <li key={lIdx}>
                  {renderFormattedInline(l.replace(/^\s*[-•]\s+/, ""))}
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={bIdx} className="whitespace-pre-wrap">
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
  "Find qualified jobs matching my profile in India",
  "Show only Bengaluru roles",
  "Exclude internships",
  "Check fresher drives I qualify for",
];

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
  const [pasteTitleInput, setPasteTitleInput] = useState("");
  const [pasteCompanyInput, setPasteCompanyInput] = useState("");
  const [pasteDescInput, setPasteDescInput] = useState("");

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
  const scrollEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeConversation?.messages.length, streamingReply]);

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
      jobTitle?: string;
      company?: string;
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
    await sendTurn({ message: msg });
  };

  const handlePasteUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pasteUrlInput.trim() || sending) return;
    const url = pasteUrlInput.trim();
    const manualDescription = pasteDescInput.trim();
    const jobTitle = pasteTitleInput.trim();
    const company = pasteCompanyInput.trim();

    setPasteBarOpen(false);
    setPasteUrlInput("");
    setPasteTitleInput("");
    setPasteCompanyInput("");
    setPasteDescInput("");

    await sendTurn({
      message: manualDescription
        ? `Inspect job link ${url} with pasted description`
        : `Inspect job link ${url}`,
      action: "paste_url",
      url,
      manualDescription: manualDescription || undefined,
      jobTitle: jobTitle || undefined,
      company: company || undefined,
    });
  };

  const handleResumeFilePicked = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".pdf")) {
      notify("Only PDF (.pdf) resumes are supported.", "warning");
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
    <div className="flex h-full w-full flex-col bg-[var(--bg-primary)]">
      {/* Minimal Single Top Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 px-4 sm:px-6">
        <span className="truncate text-sm font-medium text-[var(--fg-secondary)]">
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
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-2.5 py-1.5 text-xs font-medium text-[var(--fg-primary)] transition-colors hover:border-[var(--border-strong)]"
          >
            <SquarePen className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">New chat</span>
          </button>
        </div>
      </header>

      {/* Scrollable Centered Conversation Stream */}
      <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">
        <div className="mx-auto w-full max-w-3xl">
          {isEmpty ? (
            <div className="flex min-h-[58vh] flex-col items-center justify-center space-y-6 text-center">
              <div className="space-y-2.5">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-secondary)]">
                  <KokomiMark className="h-6 w-6 text-[var(--fg-primary)]" />
                </div>
                <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[var(--fg-primary)] sm:text-3xl">
                  Your next opportunity starts here.
                </h1>
                <p className="mx-auto max-w-md text-xs leading-relaxed text-[var(--fg-secondary)] sm:text-sm">
                  Ask me to find verified roles in India, inspect a job URL,
                  check public recruiter leads, prepare application emails, or
                  parse your PDF resume.
                </p>
              </div>

              {/* Primary Entry Actions */}
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setPasteBarOpen(true)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[var(--fg-primary)] px-4 py-2.5 text-xs font-medium text-[var(--bg-primary)] transition-opacity hover:opacity-90"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  Paste job link
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-4 py-2.5 text-xs font-medium text-[var(--fg-primary)] transition-colors hover:border-[var(--border-strong)]"
                >
                  <Paperclip className="h-3.5 w-3.5" />
                  Attach resume
                </button>
              </div>

              {/* Quick Natural Queries */}
              <div className="grid w-full max-w-xl grid-cols-1 gap-2 sm:grid-cols-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={sending}
                    onClick={() => void sendTurn({ message: prompt })}
                    className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3.5 py-2.5 text-left text-xs font-medium text-[var(--fg-primary)] transition-colors hover:border-[var(--border-strong)]"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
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
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)]">
                      <KokomiMark className="h-4 w-4 text-[var(--fg-primary)]" />
                    </div>
                  )}

                  <div
                    className={
                      m.role === "user"
                        ? "max-w-[82%] rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-4 py-2.5 text-sm text-[var(--fg-primary)]"
                        : "min-w-0 flex-1"
                    }
                  >
                    {m.role === "user" ? (
                      <p className="whitespace-pre-wrap">{m.content}</p>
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
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)]">
                    <KokomiMark className="h-4 w-4 text-[var(--fg-primary)]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    {streamingReply ? (
                      <FormattedAssistantText text={streamingReply} />
                    ) : (
                      <div className="inline-flex items-center gap-2 text-xs text-[var(--fg-secondary)]">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Analyzing verified sources and profile fit...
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
      <div className="shrink-0 bg-[var(--bg-primary)] px-4 pb-4 pt-2 sm:px-6">
        <div className="mx-auto w-full max-w-3xl space-y-2.5">
          {pasteBarOpen && (
            <Card className="space-y-2.5 p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--fg-primary)]">
                  Paste a job link to verify &amp; analyze
                </span>
                <button
                  type="button"
                  onClick={() => setPasteBarOpen(false)}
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
                  onChange={(e) => setPasteUrlInput(e.target.value)}
                  placeholder="https://boards.greenhouse.io/... or company career URL"
                  className="h-9 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 text-xs text-[var(--fg-primary)]"
                />
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={pasteTitleInput}
                    onChange={(e) => setPasteTitleInput(e.target.value)}
                    placeholder="Role title (optional)"
                    className="h-8 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2.5 text-xs"
                  />
                  <input
                    type="text"
                    value={pasteCompanyInput}
                    onChange={(e) => setPasteCompanyInput(e.target.value)}
                    placeholder="Company name (optional)"
                    className="h-8 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2.5 text-xs"
                  />
                </div>
                <textarea
                  rows={2}
                  value={pasteDescInput}
                  onChange={(e) => setPasteDescInput(e.target.value)}
                  placeholder="Optional: paste job description if the link is behind login or JS rendering"
                  className="w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-2 text-xs"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={sending}
                    className="rounded-lg bg-[var(--fg-primary)] px-3.5 py-1.5 text-xs font-medium text-[var(--bg-primary)] disabled:opacity-50"
                  >
                    Inspect Job Link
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
            accept=".pdf,application/pdf"
            onChange={(e) => void handleResumeFilePicked(e)}
            className="hidden"
          />

          <form
            onSubmit={handleComposerSubmit}
            className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-secondary)] p-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] focus-within:border-[var(--border-strong)]"
          >
            <textarea
              rows={2}
              value={composerText}
              onChange={(e) => setComposerText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void handleComposerSubmit();
                }
              }}
              placeholder="Ask KOKOMI to find jobs in Bengaluru, inspect a pasted URL, compare roles, find recruiters, or draft an email..."
              aria-label="Message KOKOMI"
              className="w-full resize-none bg-transparent px-2 py-1 text-sm text-[var(--fg-primary)] placeholder:text-[var(--fg-secondary)] focus:outline-none"
            />

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPasteBarOpen((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    pasteBarOpen
                      ? "border-[var(--fg-primary)] bg-[var(--fg-primary)] text-[var(--bg-primary)]"
                      : "border-[var(--border-primary)] bg-[var(--bg-primary)] text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <Link2 className="h-3.5 w-3.5" />
                  Paste job link
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={Boolean(uploadState?.active)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2.5 py-1.5 text-xs font-medium text-[var(--fg-primary)] transition-colors hover:border-[var(--border-strong)] disabled:opacity-50"
                >
                  <Paperclip className="h-3.5 w-3.5" />
                  Attach resume
                </button>
              </div>

              <button
                type="submit"
                disabled={sending || !composerText.trim()}
                aria-label="Send message"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--fg-primary)] text-[var(--bg-primary)] transition-opacity hover:opacity-90 disabled:opacity-35"
              >
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowUp className="h-4 w-4" />
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
