"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface Session {
  id: string;
  label: string;
  date: string;
}

export default function SessionPicker() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [selected, setSelected] = useState("");
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    fetch("/api/sessions")
      .then((r) => r.json())
      .then((data: Session[]) => {
        setSessions(data);
        if (data.length > 0) setSelected(data[0].id);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleOpen = () => {
    if (selected) router.push(`/session/${selected}`);
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-neutral-50 text-neutral-900">
      <div className="w-full max-w-lg px-6">
        <div className="mb-8">
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 mb-1">bud-tape</h1>
          <p className="text-sm text-neutral-500">Browse agent tape sessions from ~/.bub/tapes/</p>
        </div>

        {loading ? (
          <p className="text-neutral-400 text-sm">Loading sessions...</p>
        ) : sessions.length === 0 ? (
          <p className="text-neutral-400 text-sm">No tape sessions found in ~/.bub/tapes/</p>
        ) : (
          <div className="space-y-3">
            <select
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
              className="w-full bg-white border border-neutral-300 rounded-lg px-4 py-3 text-sm text-neutral-900 focus:outline-none focus:border-neutral-400 font-mono"
            >
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.id} · {new Date(s.date).toLocaleDateString()}
                </option>
              ))}
            </select>
            <button
              onClick={handleOpen}
              disabled={!selected}
              className="w-full bg-neutral-900 text-white rounded-lg px-4 py-3 text-sm font-medium hover:bg-neutral-700 disabled:opacity-40 transition-colors"
            >
              Open Session
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
