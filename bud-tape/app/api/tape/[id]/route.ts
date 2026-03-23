import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import os from "os";
import { parseJsonl } from "@/lib/tape";

const TAPES_DIR = path.join(os.homedir(), ".bub", "tapes");

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  // Sanitize: only allow alphanumeric, underscore, hyphen
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
    return NextResponse.json({ error: "Invalid session id" }, { status: 400 });
  }

  const filePath = path.join(TAPES_DIR, `${id}.jsonl`);
  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ error: "Tape not found" }, { status: 404 });
  }

  try {
    const raw = fs.readFileSync(filePath, "utf-8");
    const entries = parseJsonl(raw);
    return NextResponse.json(entries);
  } catch {
    return NextResponse.json({ error: "Failed to read tape" }, { status: 500 });
  }
}
