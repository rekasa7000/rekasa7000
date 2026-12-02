import { Redis } from "@upstash/redis";
import { NextResponse } from "next/server";
import { isBlockedName, NAME_MAX, NAME_PATTERN } from "@/lib/guestbook";

/*
 * The Spell Grove's matchmaking, for players on one Wi-Fi.
 *
 * Everyone on the same Wi-Fi reaches the site from the same public address. That address,
 * hashed with a server-side salt, names a small space holding the games being hosted on that
 * network and a short-lived mailbox per player, through which two browsers swap the offer and
 * answer they need to connect to each other directly. The address itself is never stored or
 * returned, and nothing here outlives a minute of silence.
 *
 * Player ids are public (a host's id is in the list of games), so each player also sends a
 * private key. An id belongs to the first key it is seen with, for as long as it stays in use;
 * a request for that id with any other key is refused, so nobody can read another player's
 * mail, send in their name, or take their game off the list.
 */

export const runtime = "edge";

const url = process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN;
const redis = url && token ? new Redis({ url, token }) : null;
const SALT = process.env.GROVE_LAN_SALT ?? "spell-grove-lan";

const TTL = 60;
const FRESH_MS = 15000;
const MAX_DATA = 24000;
const PEER = /^[a-z0-9]{6,16}$/;
const KEY = /^k[a-z0-9]{24,48}$/;
const KEY_TTL = TTL * 5;

type RoomRec = { name: string; mode: "coop" | "versus"; players: number; max: number; at: number };
type Mail = { from: string; kind: string; data?: unknown };

// Without Redis (local development) the lobby lives in memory so the feature still works.
const memRooms = new Map<string, Map<string, RoomRec>>();
const memBoxes = new Map<string, Mail[]>();
const memKeys = new Map<string, string>();

/**
 * The address the request came from. On Vercel `x-real-ip` and `x-forwarded-for` are set by the
 * platform, not passed through from the browser; `x-real-ip` is read first for that reason. A
 * forged address would only show someone another network's list of games: the games themselves
 * connect only across a real shared network.
 */
async function lanOf(req: Request) {
  const ip = (req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${SALT}:${ip}`)));
  return [...digest.slice(0, 8)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const bad = () => NextResponse.json({ error: "bad_request" }, { status: 400 });

/** true when `key` is the key this id was first used with (and keeps the claim fresh) */
async function owns(lan: string, peer: string, key: string) {
  const k = `grove:${lan}:key:${peer}`;
  if (redis) {
    const tx = redis.multi();
    tx.set(k, key, { nx: true, ex: KEY_TTL });
    tx.get(k);
    tx.expire(k, KEY_TTL);
    const out = (await tx.exec()) as unknown[];
    return String(out[1]) === key;
  }
  const m = `${lan}:${peer}`;
  if (!memKeys.has(m)) memKeys.set(m, key);
  return memKeys.get(m) === key;
}

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return bad();
  }
  const peer = typeof body.peer === "string" ? body.peer : "";
  const key = typeof body.key === "string" ? body.key : "";
  if (!PEER.test(peer) || !KEY.test(key)) return bad();
  const lan = await lanOf(req);
  if (!(await owns(lan, peer, key))) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const roomsKey = `grove:${lan}:rooms`;
  const boxKey = (p: string) => `grove:${lan}:box:${p}`;

  switch (body.op) {
    // collect my mail, and optionally the games on this network
    case "poll": {
      let mail: Mail[] = [];
      let rooms: Record<string, RoomRec> | null = null;
      if (redis) {
        const tx = redis.multi();
        tx.lrange<Mail>(boxKey(peer), 0, -1);
        tx.del(boxKey(peer));
        if (body.rooms) tx.hgetall<Record<string, RoomRec>>(roomsKey);
        const out = (await tx.exec()) as unknown[];
        mail = (out[0] as Mail[]) ?? [];
        rooms = body.rooms ? ((out[2] as Record<string, RoomRec> | null) ?? {}) : null;
      } else {
        mail = memBoxes.get(`${lan}:${peer}`) ?? [];
        memBoxes.delete(`${lan}:${peer}`);
        if (body.rooms) rooms = Object.fromEntries(memRooms.get(lan) ?? []);
      }
      const now = Date.now();
      const list = rooms
        ? Object.entries(rooms)
            .filter(([p, r]) => p !== peer && r && now - r.at < FRESH_MS)
            .map(([p, r]) => ({ peer: p, name: r.name, mode: r.mode, players: r.players, max: r.max }))
        : undefined;
      return NextResponse.json({ mail, rooms: list }, { headers: { "cache-control": "no-store" } });
    }

    // say I'm hosting (repeated every few seconds while I am)
    case "advertise": {
      const name = typeof body.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "";
      // the same rules as names in the guestbook
      if (!name || name.length > NAME_MAX || !NAME_PATTERN.test(name) || isBlockedName(name)) return bad();
      const mode = body.mode === "versus" ? "versus" : "coop";
      const players = Math.max(1, Math.min(4, Math.floor(Number(body.players) || 1)));
      const rec: RoomRec = { name, mode, players, max: 4, at: Date.now() };
      if (redis) {
        const tx = redis.multi();
        tx.hset(roomsKey, { [peer]: rec });
        tx.expire(roomsKey, TTL);
        await tx.exec();
      } else {
        if (!memRooms.has(lan)) memRooms.set(lan, new Map());
        memRooms.get(lan)!.set(peer, rec);
      }
      return NextResponse.json({ ok: true });
    }

    case "unadvertise": {
      if (redis) await redis.hdel(roomsKey, peer);
      else memRooms.get(lan)?.delete(peer);
      return NextResponse.json({ ok: true });
    }

    // leave a message for another player on this network
    case "send": {
      const to = typeof body.to === "string" ? body.to : "";
      const kind = typeof body.kind === "string" ? body.kind : "";
      if (!PEER.test(to) || !["offer", "answer", "full", "bye"].includes(kind)) return bad();
      if (JSON.stringify(body.data ?? null).length > MAX_DATA) return bad();
      const mail: Mail = { from: peer, kind, data: body.data };
      if (redis) {
        const tx = redis.multi();
        tx.rpush(boxKey(to), mail);
        tx.ltrim(boxKey(to), -20, -1);
        tx.expire(boxKey(to), TTL);
        await tx.exec();
      } else {
        const k = `${lan}:${to}`;
        memBoxes.set(k, [...(memBoxes.get(k) ?? []), mail].slice(-20));
      }
      return NextResponse.json({ ok: true });
    }
  }
  return bad();
}
