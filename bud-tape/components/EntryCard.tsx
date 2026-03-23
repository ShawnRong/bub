"use client";

import { useState } from "react";
import type { TapeEntry } from "@/lib/tape";
import { formatRelativeTime } from "@/lib/tape";

interface EntryCardProps {
  entry: TapeEntry;
}

function PrettyJson({ value }: { value: unknown }) {
  return (
    <pre className="text-xs font-mono text-neutral-600 whitespace-pre-wrap break-all overflow-auto max-h-96">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

function Timestamp({ date }: { date: string }) {
  if (!date) return null;
  return (
    <span title={date} className="text-xs text-neutral-400 ml-2 cursor-default">
      {formatRelativeTime(date)}
    </span>
  );
}

function CollapsibleCard({
  label,
  labelClass,
  children,
  defaultOpen = false,
}: {
  label: string;
  labelClass?: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border border-neutral-200 rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-3 py-2 bg-neutral-50 hover:bg-neutral-100 transition-colors"
      >
        <span className={`text-xs font-mono font-medium ${labelClass ?? "text-neutral-500"}`}>
          {label}
        </span>
        <span className="text-neutral-400 text-xs">{open ? "▲" : "▼"}</span>
      </button>
      {open && <div className="px-3 py-3 bg-white">{children}</div>}
    </div>
  );
}

export default function EntryCard({ entry }: EntryCardProps) {
  const { kind, payload, date } = entry;

  if (kind === "message") {
    const role = String(payload.role ?? "unknown");
    const content = payload.content;

    const roleColors: Record<string, string> = {
      user: "text-sky-600",
      assistant: "text-emerald-600",
      tool: "text-amber-600",
    };
    const roleColor = roleColors[role] ?? "text-neutral-600";

    const roleBg: Record<string, string> = {
      user: "border-sky-200 bg-sky-50",
      assistant: "border-emerald-200 bg-emerald-50",
      tool: "border-amber-200 bg-amber-50",
    };
    const bg = roleBg[role] ?? "border-neutral-200 bg-neutral-50";

    return (
      <div className={`border rounded-lg px-4 py-3 ${bg}`}>
        <div className="flex items-center mb-2">
          <span className={`text-xs font-semibold uppercase tracking-wider ${roleColor}`}>{role}</span>
          <Timestamp date={date} />
        </div>
        {typeof content === "string" ? (
          <p className="text-sm text-neutral-800 whitespace-pre-wrap break-words">{content}</p>
        ) : (
          <PrettyJson value={content} />
        )}
      </div>
    );
  }

  if (kind === "tool_call") {
    const calls = payload.calls as unknown[];
    if (!Array.isArray(calls)) return null;
    return (
      <div className="space-y-2">
        {calls.map((call, i) => {
          const c = call as Record<string, unknown>;
          const fn = c.function as Record<string, unknown> | undefined;
          const name = fn?.name ?? "unknown";
          let args: unknown = fn?.arguments;
          if (typeof args === "string") {
            try {
              args = JSON.parse(args);
            } catch {
              // keep as string
            }
          }
          return (
            <CollapsibleCard
              key={i}
              label={`tool_call · ${name}`}
              labelClass="text-amber-600"
              defaultOpen
            >
              <PrettyJson value={args} />
            </CollapsibleCard>
          );
        })}
      </div>
    );
  }

  if (kind === "tool_result") {
    const results = payload.results as unknown[];
    if (!Array.isArray(results)) return null;
    return (
      <div className="space-y-2">
        {results.map((result, i) => (
          <CollapsibleCard key={i} label={`tool_result [${i}]`} labelClass="text-amber-700">
            {typeof result === "string" ? (
              <pre className="text-xs font-mono text-neutral-600 whitespace-pre-wrap break-all max-h-64 overflow-auto">
                {result}
              </pre>
            ) : (
              <PrettyJson value={result} />
            )}
          </CollapsibleCard>
        ))}
      </div>
    );
  }

  if (kind === "system") {
    const content = payload.content as string | undefined;
    return (
      <CollapsibleCard label="system prompt" labelClass="text-violet-600">
        <pre className="text-xs font-mono text-neutral-500 whitespace-pre-wrap break-all max-h-64 overflow-auto">
          {content ?? ""}
        </pre>
      </CollapsibleCard>
    );
  }

  if (kind === "anchor") {
    const name = String(payload.name ?? "");
    const state = payload.state as Record<string, unknown> | undefined;
    const summary = typeof state?.summary === "string" ? state.summary : null;
    const otherState = state
      ? Object.entries(state).filter(([k]) => k !== "summary")
      : [];

    // Handoff with a summary — render as a prominent card
    if (summary) {
      return (
        <div className="border border-blue-200 bg-blue-50 rounded-lg px-4 py-3">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-2 h-2 rounded-full bg-blue-500 flex-shrink-0" />
            <span className="text-xs font-semibold text-blue-700 font-mono">{name}</span>
            {otherState.length > 0 && (
              <span className="text-xs text-blue-400 font-mono">
                {otherState.map(([k, v]) => `${k}=${v}`).join(" · ")}
              </span>
            )}
            <Timestamp date={date} />
          </div>
          <p className="text-sm text-neutral-700 whitespace-pre-wrap leading-relaxed">{summary}</p>
        </div>
      );
    }

    // Simple anchor (e.g. session/start with just owner=human)
    return (
      <div className="flex items-center gap-3 py-1">
        <div className="flex-shrink-0 w-2.5 h-2.5 rounded-full bg-blue-400" />
        <span className="text-xs font-mono text-blue-600 font-semibold">{name}</span>
        {otherState.length > 0 && (
          <span className="text-xs text-neutral-400 font-mono">
            {otherState.map(([k, v]) => `${k}=${v}`).join(" · ")}
          </span>
        )}
        <Timestamp date={date} />
      </div>
    );
  }

  if (kind === "event") {
    const name = String(payload.name ?? "");
    const data = payload.data as Record<string, unknown> | undefined;

    // Token usage event
    if (name === "run" && data?.usage) {
      const usage = data.usage as Record<string, unknown>;
      return (
        <div className="flex items-center gap-2 py-1 text-xs text-neutral-500 font-mono">
          <span className="text-neutral-300">·</span>
          <span>
            tokens: {String(usage.total_tokens ?? 0)} (prompt {String(usage.prompt_tokens ?? 0)} + completion{" "}
            {String(usage.completion_tokens ?? 0)})
          </span>
          {data?.model != null && <span className="text-neutral-400">· {String(data.model)}</span>}
        </div>
      );
    }

    // loop.step.start — show prompt preview
    if (name === "loop.step.start") {
      const prompt = data?.prompt;
      if (typeof prompt === "string" && prompt !== "Continue the task.") {
        return null; // already shown as user message
      }
      return null;
    }

    // loop.start — show model
    if (name === "loop.start") {
      return (
        <div className="flex items-center gap-2 py-1 text-xs text-violet-600 font-mono">
          <span className="text-neutral-300">·</span>
          <span>loop start · {String(data?.model ?? "")}</span>
        </div>
      );
    }

    // generic event
    return (
      <div className="flex items-center gap-2 py-1 text-xs text-neutral-400 font-mono">
        <span>·</span>
        <span className="text-neutral-400">{name}</span>
        <Timestamp date={date} />
      </div>
    );
  }

  // fallback
  return (
    <CollapsibleCard label={kind} labelClass="text-neutral-400">
      <PrettyJson value={payload} />
    </CollapsibleCard>
  );
}
