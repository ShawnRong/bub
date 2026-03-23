import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import os from "os";

const TAPES_DIR = path.join(os.homedir(), ".bub", "tapes");

export async function GET() {
  try {
    if (!fs.existsSync(TAPES_DIR)) {
      return NextResponse.json([]);
    }

    const files = fs
      .readdirSync(TAPES_DIR)
      .filter((f) => f.endsWith(".jsonl") && f.includes("__"));

    const sessions = files
      .map((file) => {
        const id = file.replace(/\.jsonl$/, "");
        const filePath = path.join(TAPES_DIR, file);
        const stat = fs.statSync(filePath);
        return {
          id,
          mtime: stat.mtimeMs,
          label: id,
          date: stat.mtime.toISOString(),
        };
      })
      .sort((a, b) => b.mtime - a.mtime)
      .map(({ id, label, date }) => ({ id, label, date }));

    return NextResponse.json(sessions);
  } catch {
    return NextResponse.json({ error: "Failed to list sessions" }, { status: 500 });
  }
}
