import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

/*
 * Development only: the voxel lab posts each rendered frame here, and it is saved as the
 * still for that model in public/images/voxel. Production answers 404.
 *
 * Because it writes to disk, it only accepts what the lab sends: a JSON request (so a page on
 * another site cannot reach it without a preflight, which is never granted) from this same
 * origin, holding a WebP of sensible size under a plain name.
 */

export const runtime = "nodejs";

const MAX_BYTES = 4 * 1024 * 1024;
const LOCAL = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** both the page (Origin) and the address it reached (Host) must be this machine, by name */
function fromLocalLab(req: Request) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (!origin || !host) return false;
  try {
    const o = new URL(origin);
    const h = new URL(`http://${host}`);
    // checking the Host name too defeats DNS rebinding, where a foreign name points at 127.0.0.1
    return o.protocol === "http:" && LOCAL.has(o.hostname) && LOCAL.has(h.hostname) && o.host === h.host;
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  if (process.env.NODE_ENV === "production") return new NextResponse(null, { status: 404 });

  if (!req.headers.get("content-type")?.startsWith("application/json") || !fromLocalLab(req)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { name, data } = (await req.json()) as { name?: string; data?: string };
  if (!name || !/^[a-z0-9-]{1,40}$/.test(name) || !data?.startsWith("data:image/webp;base64,")) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const bytes = Buffer.from(data.slice(data.indexOf(",") + 1), "base64");
  const webp = bytes.length > 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
  if (!webp || bytes.length > MAX_BYTES) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const dir = path.join(process.cwd(), "public", "images", "voxel");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, `${name}.webp`), bytes);
  return NextResponse.json({ name, bytes: bytes.length });
}
