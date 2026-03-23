"use client";

import { useEffect, useRef } from "react";
import type { TapeEntry } from "@/lib/tape";
import type { GroupedItem } from "@/lib/groupTurns";
import EntryCard from "./EntryCard";

interface MessagePaneProps {
  entries: TapeEntry[];
  groups: GroupedItem[];
  hiddenIds: Set<number>;
  activeScrollId: number | null;
  entryRefs: React.MutableRefObject<Map<number, HTMLElement>>;
}

export default function MessagePane({ entries, groups, hiddenIds, activeScrollId, entryRefs }: MessagePaneProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (activeScrollId === null) return;
    const node = entryRefs.current.get(activeScrollId);
    if (node) node.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [activeScrollId, entryRefs]);

  // Build section headers: map scrollEntryId → header label
  const sectionHeaders = new Map<number, { label: string; sub?: string; isLoop?: boolean }>();
  for (const group of groups) {
    if (group.kind === "anchor") {
      // anchors render as cards themselves, no separate header needed
    } else {
      // Loop header at first step scroll target
      sectionHeaders.set(group.scrollEntryId, {
        label: group.label,
        sub: group.model ? group.model.split(":").pop() : undefined,
        isLoop: true,
      });
      for (const step of group.steps) {
        const elapsed = step.elapsedMs !== undefined ? `${(step.elapsedMs / 1000).toFixed(1)}s` : "";
        const statusIcon = step.status === "ok" ? "✓" : step.status === "continue" ? "→" : step.status === "error" ? "✗" : "";
        sectionHeaders.set(step.scrollEntryId, {
          label: step.label,
          sub: [elapsed, statusIcon].filter(Boolean).join(" "),
        });
      }
    }
  }

  const rendered: React.ReactNode[] = [];

  for (const entry of entries) {
    // Skip hidden scaffolding entries
    if (hiddenIds.has(entry.id)) continue;

    const header = sectionHeaders.get(entry.id);
    if (header) {
      rendered.push(
        <div
          key={`header-${entry.id}`}
          ref={(el) => { if (el) entryRefs.current.set(entry.id, el); }}
          className={`sticky top-0 z-10 backdrop-blur-sm px-4 py-2 flex items-center gap-2 ${
            header.isLoop
              ? "bg-violet-50/95 border-b border-violet-100"
              : "bg-white/95 border-b border-neutral-100"
          }`}
        >
          <span className={`text-xs font-semibold ${header.isLoop ? "text-violet-600" : "text-neutral-500"}`}>
            {header.label}
          </span>
          {header.sub && (
            <span className={`text-xs font-mono ${header.isLoop ? "text-violet-400" : "text-neutral-400"}`}>
              {header.sub}
            </span>
          )}
        </div>
      );
    }

    rendered.push(
      <div
        key={entry.id}
        className="px-4 py-1.5"
        ref={(el) => {
          // Register all entries as potential scroll targets (anchors use entryIds[0] directly)
          if (el) entryRefs.current.set(entry.id, el);
        }}
      >
        <EntryCard entry={entry} />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-3 border-b border-neutral-200">
        <h2 className="text-xs font-semibold text-neutral-400 uppercase tracking-wider">Messages</h2>
      </div>
      <div ref={scrollRef} className="flex-1 overflow-y-auto py-2">
        {rendered}
      </div>
    </div>
  );
}
