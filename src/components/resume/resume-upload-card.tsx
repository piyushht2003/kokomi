"use client";

import React, { useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileText,
  Info,
  Loader2,
  RefreshCw,
  Trash2,
  Upload,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useKokomi } from "@/context/kokomi-context";

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ResumeUploadCard() {
  const {
    profile,
    aiStatus,
    uploadResumeWithProgress,
    deleteActiveResume,
    notify,
  } = useKokomi();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploadStage, setUploadStage] = useState<
    "idle" | "uploading" | "processing"
  >("idle");
  const [uploadPercent, setUploadPercent] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [lastStats, setLastStats] = useState<{
    pages: number;
    chars: number;
  } | null>(null);

  const processFile = async (file: File) => {
    setErrorMessage(null);
    setWarnings([]);

    if (!/\.(pdf|docx)$/i.test(file.name)) {
      setErrorMessage("Only PDF or DOCX resume files are accepted.");
      return;
    }
    if (file.size === 0) {
      setErrorMessage("The selected PDF file is empty.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorMessage("PDF exceeds the 10 MB size limit.");
      return;
    }

    setUploadStage("uploading");
    setUploadPercent(0);

    try {
      const result = await uploadResumeWithProgress(file, (pct) => {
        setUploadPercent(pct);
        if (pct >= 100) {
          setUploadStage("processing");
        }
      });

      setUploadStage("idle");
      setUploadPercent(100);
      setWarnings(result.warnings);
      setLastStats({
        pages: result.pageCount,
        chars: result.extractedCharacterCount,
      });
      notify(
        `Extracted ${result.pageCount} page${result.pageCount === 1 ? "" : "s"} from ${file.name}`,
        "success"
      );
    } catch (err) {
      setUploadStage("idle");
      setUploadPercent(0);
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to process PDF resume.";
      setErrorMessage(msg);
      notify("PDF extraction failed", "danger");
    }
  };

  const onFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processFile(file);
    }
    e.target.value = "";
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const active = profile.activeResume;
  const isBusy = uploadStage !== "idle";

  return (
    <Card className="p-6">
      <div className="flex flex-col gap-3 border-b border-[var(--border-primary)] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-[var(--fg-primary)]">
            PDF Resume Document
          </h2>
          <p className="mt-0.5 text-xs text-[var(--fg-secondary)]">
            Upload a text-based PDF (max 10 MB). Stored privately in your local
            application storage.
          </p>
        </div>

        <Badge tone={aiStatus.aiConfigured ? "success" : "muted"} mono>
          {aiStatus.aiConfigured
            ? `Parser: ${aiStatus.configuredProvider}`
            : "Parser: Local structured fallback"}
        </Badge>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        onChange={onFileInputChange}
        className="sr-only"
        aria-label="Upload PDF resume"
      />

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!isBusy) setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={onDrop}
        className={`mt-4 rounded-xl border border-dashed p-5 transition-colors ${
          dragActive
            ? "border-[var(--fg-primary)] bg-[var(--bg-muted)]"
            : "border-[var(--border-strong)] bg-[var(--bg-primary)]"
        }`}
      >
        {isBusy ? (
          <div className="space-y-3 py-2">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-2 font-medium text-[var(--fg-primary)]">
                <Loader2 className="h-4 w-4 animate-spin" />
                {uploadStage === "uploading"
                  ? "Uploading PDF resume..."
                  : "Extracting text & parsing candidate fields..."}
              </span>
              <span className="font-mono tabular-nums text-[var(--fg-secondary)]">
                {uploadPercent}%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]">
              <div
                className="h-full bg-[var(--fg-primary)] transition-[width] duration-200"
                style={{ width: `${Math.max(8, uploadPercent)}%` }}
              />
            </div>
          </div>
        ) : active ? (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] text-[var(--fg-primary)]">
                <FileText className="h-5 w-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-sm font-semibold text-[var(--fg-primary)]">
                    {active.originalName}
                  </p>
                  <Badge tone="success">
                    <CheckCircle2 className="h-3 w-3" />
                    Extracted
                  </Badge>
                </div>
                <p className="font-mono text-[11px] text-[var(--fg-secondary)]">
                  {formatFileSize(active.sizeBytes)} · {active.pageCount} page
                  {active.pageCount === 1 ? "" : "s"} · Uploaded{" "}
                  {active.uploadedAt.slice(0, 10)}
                  {lastStats ? ` · ${lastStats.chars} chars read` : ""}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href="/api/resume/file"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
              >
                View PDF
                <ExternalLink className="h-3 w-3" />
              </a>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--fg-primary)] px-3 py-1.5 text-xs font-medium text-[var(--bg-primary)] hover:opacity-90"
              >
                <RefreshCw className="h-3 w-3" />
                Replace PDF
              </button>
              <button
                type="button"
                onClick={() => void deleteActiveResume()}
                aria-label="Remove uploaded PDF"
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-2.5 py-1.5 text-xs font-medium text-[var(--fg-secondary)] hover:text-[var(--status-danger-fg)]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-4 text-center">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-primary)] bg-[var(--bg-secondary)] text-[var(--fg-primary)]">
              <Upload className="h-4 w-4" />
            </div>
            <p className="text-sm font-medium text-[var(--fg-primary)]">
              Drop your PDF resume here, or browse to upload
            </p>
            <p className="mt-1 text-xs text-[var(--fg-secondary)]">
              KOKOMI extracts your contact details, education, experience,
              skills, and projects for you to review and confirm.
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[var(--fg-primary)] px-4 py-2 text-xs font-medium text-[var(--bg-primary)] hover:opacity-90"
            >
              <Upload className="h-3.5 w-3.5" />
              Select PDF file
            </button>
          </div>
        )}
      </div>

      {/* Honest Error Feedback */}
      {errorMessage && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3.5 text-xs text-[var(--status-danger-fg)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="space-y-0.5">
            <p className="font-semibold">Unable to process PDF</p>
            <p>{errorMessage}</p>
          </div>
        </div>
      )}

      {/* Parser Notice / Warnings */}
      {warnings.length > 0 && (
        <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-muted)]/60 p-3.5 text-xs text-[var(--fg-secondary)]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--fg-primary)]" />
          <div className="space-y-1">
            {warnings.map((w, i) => (
              <p key={i}>{w}</p>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
