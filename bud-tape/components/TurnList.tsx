"use client";

import { useState } from "react";
import type { GroupedItem, LoopGroup, StepTurn } from "@/lib/groupTurns";

interface TurnListProps {
  groups: GroupedItem[];
  activeKey: string;
  onSelectKey: (key: string, firstEntryId: number) => void;
}

function StepRow({
  step,
  loopIndex,
  activeKey,
  onSelectKey,
}: {
  step: StepTurn;
  loopIndex: number;
  activeKey: string;
  onSelectKey: (key: string, firstEntryId: number) => void;
}) {
  const key = `loop-${loopIndex}-step-${step.step}`;
  const isActive = activeKey === key;

  const statusColor =
    step.status === "ok"
      ? "text-emerald-600"
      : step.status === "continue"
        ? "text-amber-500"
        : step.status === "error"
          ? "text-red-500"
          : "text-neutral-400";
  const statusIcon =
    step.status === "ok" ? "✓" : step.status === "continue" ? "→" : step.status === "error" ? "✗" : "·";

  return (
    <button
      onClick={() => onSelectKey(key, step.scrollEntryId)}
      className={`w-full text-left pl-6 pr-3 py-1.5 rounded transition-colors text-xs flex items-center justify-between ${
        isActive ? "bg-neutral-100 text-neutral-900" : "text-neutral-500 hover:bg-neutral-100 hover:text-neutral-700"
      }`}
    >
      <span>{step.label}</span>
      <span className={`font-mono ml-2 flex-shrink-0 ${statusColor}`}>
        {step.elapsedMs !== undefined ? `${(step.elapsedMs / 1000).toFixed(1)}s` : ""} {statusIcon}
      </span>
    </button>
  );
}

function LoopRow({
  group,
  activeKey,
  onSelectKey,
}: {
  group: LoopGroup;
  activeKey: string;
  onSelectKey: (key: string, firstEntryId: number) => void;
}) {
  const loopKey = `loop-${group.loopIndex}`;
  const isActive = activeKey === loopKey;
  const anyStepActive = group.steps.some(
    (s) => activeKey === `loop-${group.loopIndex}-step-${s.step}`
  );
  const [open, setOpen] = useState(true);

  const modelShort = group.model ? group.model.split(":").pop() ?? group.model : "";
  const firstId = group.scrollEntryId;

  const lastStep = group.steps[group.steps.length - 1];
  const finalStatus = lastStep?.status;
  const totalMs = group.steps.reduce((sum, s) => sum + (s.elapsedMs ?? 0), 0);

  return (
    <div>
      <div
        className={`flex items-center rounded transition-colors ${
          isActive || anyStepActive ? "bg-neutral-100" : ""
        }`}
      >
        <button
          onClick={() => setOpen((v) => !v)}
          className="flex-shrink-0 w-6 h-7 flex items-center justify-center text-neutral-400 hover:text-neutral-600 text-xs"
        >
          {open ? "▾" : "▸"}
        </button>
        <button
          onClick={() => firstId !== undefined && onSelectKey(loopKey, firstId)}
          className={`flex-1 text-left py-1.5 pr-3 text-sm font-medium transition-colors truncate ${
            isActive ? "text-neutral-900" : "text-neutral-700 hover:text-neutral-900"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-violet-400 flex-shrink-0" />
              {group.label}
            </span>
            <span className="text-xs text-neutral-400 font-normal flex-shrink-0">
              {group.steps.length} steps · {(totalMs / 1000).toFixed(1)}s
            </span>
          </div>
          {modelShort && (
            <div className="text-xs text-neutral-400 font-normal pl-3 truncate">{modelShort}</div>
          )}
        </button>
      </div>

      {open && (
        <div className="ml-1 border-l border-neutral-200 pl-1 space-y-0.5 mb-1">
          {group.steps.map((step) => (
            <StepRow
              key={step.step}
              step={step}
              loopIndex={group.loopIndex}
              activeKey={activeKey}
              onSelectKey={onSelectKey}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function TurnList({ groups, activeKey, onSelectKey }: TurnListProps) {
  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-3 border-b border-neutral-200">
        <h2 className="text-xs font-semibold text-neutral-400 uppercase tracking-wider">Turns</h2>
      </div>
      <div className="flex-1 overflow-y-auto px-2 py-2 space-y-0.5">
        {groups.map((group, i) => {
          if (group.kind === "anchor") {
            const key = `anchor-${group.entryIds[0]}`;
            const isActive = activeKey === key;
            return (
              <button
                key={i}
                onClick={() => onSelectKey(key, group.entryIds[0])}
                className={`w-full text-left px-3 py-2 rounded-lg transition-colors text-sm ${
                  isActive
                    ? "bg-neutral-100 text-neutral-900"
                    : "text-neutral-500 hover:bg-neutral-100 hover:text-neutral-700"
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full flex-shrink-0 ${group.hasHandoff ? "bg-blue-500" : "bg-blue-300"}`} />
                  <span className="font-mono text-xs truncate">{group.anchorName}</span>
                  {group.hasHandoff && (
                    <span className="ml-auto text-xs text-blue-400 flex-shrink-0">handoff</span>
                  )}
                </div>
                {group.date && (
                  <div className="text-xs text-neutral-400 mt-0.5 pl-4">
                    {new Date(group.date).toLocaleTimeString()}
                  </div>
                )}
              </button>
            );
          }
          return (
            <LoopRow
              key={i}
              group={group}
              activeKey={activeKey}
              onSelectKey={onSelectKey}
            />
          );
        })}
      </div>
    </div>
  );
}
