"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import type { TapeEntry } from "@/lib/tape";
import type { GroupedItem } from "@/lib/groupTurns";
import { groupByLoops } from "@/lib/groupTurns";
import TurnList from "@/components/TurnList";
import MessagePane from "@/components/MessagePane";

export default function SessionPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [entries, setEntries] = useState<TapeEntry[]>([]);
  const [groups, setGroups] = useState<GroupedItem[]>([]);
  const [hiddenIds, setHiddenIds] = useState<Set<number>>(new Set());
  const [activeKey, setActiveKey] = useState("");
  const [activeScrollId, setActiveScrollId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const entryRefs = useRef<Map<number, HTMLElement>>(new Map());

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    fetch(`/api/tape/${encodeURIComponent(id)}`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((data: TapeEntry[]) => {
        setEntries(data);
        const result = groupByLoops(data);
        setGroups(result.groups);
        setHiddenIds(result.hiddenIds);
        setLoading(false);
      })
      .catch((err) => {
        setError(String(err));
        setLoading(false);
      });
  }, [id]);

  const handleSelectKey = (key: string, scrollId: number) => {
    setActiveKey(key);
    setActiveScrollId(scrollId);
  };

  const loopCount = groups.filter((g) => g.kind === "loop").length;
  const stepCount = groups
    .filter((g) => g.kind === "loop")
    .reduce((sum, g) => sum + (g.kind === "loop" ? g.steps.length : 0), 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-neutral-50 text-neutral-400 text-sm">
        Loading tape…
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-neutral-50 text-red-500 text-sm gap-4">
        <p>Error: {error}</p>
        <button
          onClick={() => router.push("/")}
          className="text-neutral-400 hover:text-neutral-700 text-xs underline"
        >
          ← Back
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-white text-neutral-900">
      <header className="flex items-center gap-4 px-4 py-3 border-b border-neutral-200 flex-shrink-0">
        <button
          onClick={() => router.push("/")}
          className="text-neutral-400 hover:text-neutral-700 text-sm transition-colors"
        >
          ← bud-tape
        </button>
        <span className="text-neutral-300">·</span>
        <span className="font-mono text-xs text-neutral-400 truncate">{id}</span>
        <span className="ml-auto text-xs text-neutral-400">
          {entries.length} entries · {loopCount} loop{loopCount !== 1 ? "s" : ""} · {stepCount} steps
        </span>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <aside className="w-64 flex-shrink-0 border-r border-neutral-200 overflow-hidden bg-neutral-50">
          <TurnList
            groups={groups}
            activeKey={activeKey}
            onSelectKey={handleSelectKey}
          />
        </aside>

        <main className="flex-1 overflow-hidden bg-white">
          <MessagePane
            entries={entries}
            groups={groups}
            hiddenIds={hiddenIds}
            activeScrollId={activeScrollId}
            entryRefs={entryRefs}
          />
        </main>
      </div>
    </div>
  );
}
