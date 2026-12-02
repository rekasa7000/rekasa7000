/*
 * Playing the Spell Grove together, on one Wi-Fi only.
 *
 * Finding each other: /api/grove/signal files you under the address the site sees you arriving
 * from (your router's public address, shared by everyone on the same Wi-Fi), hashed. Players on
 * the same network see who is hosting there and swap the two messages needed to connect, an
 * offer and an answer, through short-lived mailboxes the browser checks about once a second.
 *
 * Playing: the game itself runs over a direct browser-to-browser connection (WebRTC) set up with
 * no STUN or TURN servers, so it can only use addresses on the local network. If the two devices
 * cannot reach each other directly, as on another network or a guest Wi-Fi that keeps devices
 * apart, the connection fails, by design.
 */

export type Mode = "coop" | "versus";
export const MAX_PLAYERS = 4;

export type Room = { peer: string; name: string; mode: Mode; players: number; max: number };

export type LobbyState =
  | { kind: "off" }
  | { kind: "unavailable"; text: string }
  | { kind: "looking" }
  | { kind: "ready" }
  | { kind: "hosting"; mode: Mode; players: number }
  | { kind: "joining"; host: string }
  | { kind: "joined"; host: string; mode: Mode }
  | { kind: "error"; text: string };

/** what the game sees of the connection: ids are small numbers, the host is 0 */
export interface Sender {
  toHost(msg: object, fast?: boolean): void;
  toAll(msg: object, fast?: boolean, except?: number): void;
  toOne(id: number, msg: object): void;
  binAll(buf: ArrayBuffer): void;
  binOne(id: number, buf: ArrayBuffer): void;
}

export interface GameSide {
  hostStart(mode: Mode, name: string, send: Sender): void;
  guestStart(name: string, send: Sender): void;
  stop(reason?: string): void;
  guestLeft(id: number): void;
  fromGuest(id: number, msg: Record<string, unknown>): void;
  fromHost(msg: Record<string, unknown>): void;
  fromHostBin(buf: ArrayBuffer): void;
}

type Sig = { to: string; from: string; kind: "offer" | "answer" | "full" | "bye"; data?: unknown };

interface Peer {
  id: number;
  peer: string;
  pc: RTCPeerConnection;
  ev: RTCDataChannel | null;
  st: RTCDataChannel | null;
  open: boolean;
  /** the other side replied, so a failure after this is the network, not a vanished game */
  answered: boolean;
}

const NO_WIFI = "Couldn't connect directly. Are you both on the same Wi-Fi? Guest and public networks often keep devices apart.";
const NO_ANSWER = "That game didn't answer. It may have just ended: pick it again, or host your own.";

type Poll = { mail?: { from: string; kind: Sig["kind"]; data?: unknown }[]; rooms?: Room[] };

const signal = (body: Record<string, unknown>): Promise<Poll | null> =>
  fetch("/api/grove/signal", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
    .then((r) => (r.ok ? (r.json() as Promise<Poll>) : null))
    .catch(() => null);

/** every local address found, so the offer or answer goes in one message instead of many */
const gathered = (pc: RTCPeerConnection) =>
  new Promise<void>((resolve) => {
    if (pc.iceGatheringState === "complete") return resolve();
    const done = () => {
      if (pc.iceGatheringState !== "complete") return;
      pc.removeEventListener("icegatheringstatechange", done);
      resolve();
    };
    pc.addEventListener("icegatheringstatechange", done);
    setTimeout(resolve, 2500);
  });
/** no STUN, no TURN: only local-network addresses are offered */
const RTC: RTCConfiguration = { iceServers: [] };
const CONNECT_MS = 12000;

/** lowercase letters and digits from the browser's secure random source */
const randomId = (n: number) => {
  const bytes = crypto.getRandomValues(new Uint8Array(n));
  return Array.from(bytes, (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
};

export class Lobby {
  private me = randomId(12);
  /** proves to the lobby that requests for `me` come from this page; never shown to anyone */
  private key = `k${randomId(31)}`;
  private live = false;
  private poller: ReturnType<typeof setInterval> | null = null;
  private polling = false;
  private ticks = 0;
  private lastAd = 0;
  private name = "";
  private mode: Mode = "coop";
  private role: "idle" | "host" | "guest" = "idle";
  private peers = new Map<string, Peer>();
  private nextId = 1;
  private hostPeer: Peer | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private game: GameSide,
    private onRooms: (rooms: Room[]) => void,
    private onState: (s: LobbyState) => void,
  ) {}

  /** start listing games on this network, and checking for messages */
  async open(name: string) {
    this.name = name;
    if (this.live) return;
    if (typeof RTCPeerConnection === "undefined") {
      this.onState({ kind: "unavailable", text: "Playing together needs a browser that can connect directly to another one." });
      return;
    }
    this.onState({ kind: "looking" });
    const first = await this.call({ op: "poll", rooms: true });
    if (!first) {
      this.onState({ kind: "error", text: "Couldn't reach the lobby. Check your connection and try again." });
      return;
    }
    this.live = true;
    this.take(first);
    this.onState({ kind: "ready" });
    this.poller = setInterval(() => void this.poll(), 1000);
  }

  private call(body: Record<string, unknown>) {
    return signal({ ...body, peer: this.me, key: this.key });
  }

  private async poll() {
    // a guest that is playing needs no more mail
    if (!this.live || this.polling || (this.role === "guest" && this.hostPeer?.open)) return;
    this.polling = true;
    this.ticks++;
    if (this.role === "host" && Date.now() - this.lastAd > 5000) this.advertise();
    const r = await this.call({ op: "poll", rooms: this.role === "idle" && this.ticks % 2 === 0 });
    this.polling = false;
    if (r) this.take(r);
  }

  private take(r: Poll) {
    for (const m of r.mail ?? []) void this.signal({ to: this.me, from: m.from, kind: m.kind, data: m.data });
    if (r.rooms) this.onRooms(r.rooms);
  }

  setName(name: string) {
    this.name = name;
    if (this.role === "host") this.advertise();
  }

  private advertise() {
    const players = 1 + [...this.peers.values()].filter((p) => p.open).length;
    this.lastAd = Date.now();
    void this.call({ op: "advertise", name: this.name, mode: this.mode, players, max: MAX_PLAYERS });
    this.onState({ kind: "hosting", mode: this.mode, players });
  }

  private sig(to: string, kind: Sig["kind"], data?: unknown) {
    void this.call({ op: "send", to, kind, data });
  }

  /* ── hosting ── */

  host(mode: Mode) {
    if (!this.live) return;
    this.leave();
    this.role = "host";
    this.mode = mode;
    window.addEventListener("pagehide", this.withdraw);
    this.game.hostStart(mode, this.name, this.sender());
    this.advertise();
  }

  /* ── joining ── */

  async join(host: string) {
    if (!this.live) return;
    this.leave();
    this.role = "guest";
    this.onState({ kind: "joining", host });
    const p = this.makePeer(host, 0);
    this.hostPeer = p;
    this.wire(p, p.pc.createDataChannel("ev", { ordered: true }), "ev");
    this.wire(p, p.pc.createDataChannel("st", { ordered: false, maxRetransmits: 0 }), "st");
    await p.pc.setLocalDescription(await p.pc.createOffer());
    await gathered(p.pc);
    this.sig(host, "offer", p.pc.localDescription?.toJSON());
    this.timer = setTimeout(() => {
      if (!p.open) this.fail(p.answered ? NO_WIFI : NO_ANSWER);
    }, CONNECT_MS);
  }

  /* ── signalling ── */

  private async signal(s: Sig) {
    if (s.kind === "bye") {
      const p = this.peers.get(s.from);
      if (p) this.drop(p);
      return;
    }
    if (s.kind === "full") {
      this.fail("That game is full.");
      return;
    }
    if (s.kind === "offer" && this.role === "host") {
      const open = [...this.peers.values()].filter((p) => p.open).length;
      if (open + 1 >= MAX_PLAYERS) {
        this.sig(s.from, "full");
        return;
      }
      const p = this.makePeer(s.from, this.nextId++);
      p.pc.ondatachannel = (e) => this.wire(p, e.channel, e.channel.label === "st" ? "st" : "ev");
      await p.pc.setRemoteDescription(s.data as RTCSessionDescriptionInit);
      await p.pc.setLocalDescription(await p.pc.createAnswer());
      await gathered(p.pc);
      this.sig(s.from, "answer", p.pc.localDescription?.toJSON());
      // a guest that never opens its channel is forgotten
      setTimeout(() => {
        if (!p.open) this.drop(p);
      }, CONNECT_MS);
      return;
    }
    const p = this.peers.get(s.from);
    if (!p) return;
    if (s.kind === "answer" && !p.pc.remoteDescription) {
      p.answered = true;
      await p.pc.setRemoteDescription(s.data as RTCSessionDescriptionInit).catch(() => {});
    }
  }

  private makePeer(peer: string, id: number): Peer {
    const pc = new RTCPeerConnection(RTC);
    const p: Peer = { id, peer, pc, ev: null, st: null, open: false, answered: false };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed" || pc.connectionState === "closed" || pc.connectionState === "disconnected") {
        if (this.role === "guest" && p === this.hostPeer) {
          this.fail(p.open ? "The host left, or the connection dropped." : NO_WIFI);
        } else this.drop(p);
      }
    };
    this.peers.set(peer, p);
    return p;
  }

  private wire(p: Peer, ch: RTCDataChannel, label: "ev" | "st") {
    ch.binaryType = "arraybuffer";
    if (label === "ev") p.ev = ch;
    else p.st = ch;
    ch.onopen = () => {
      if (label !== "ev" || p.open) return;
      p.open = true;
      if (this.role === "guest") {
        if (this.timer) clearTimeout(this.timer);
        this.game.guestStart(this.name, this.sender());
      } else this.advertise();
    };
    ch.onmessage = (e) => {
      if (typeof e.data !== "string") {
        if (this.role === "guest") this.game.fromHostBin(e.data as ArrayBuffer);
        return;
      }
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(e.data) as Record<string, unknown>;
      } catch {
        return;
      }
      if (this.role === "host") this.game.fromGuest(p.id, msg);
      else {
        if (msg.t === "welcome") this.onState({ kind: "joined", host: p.peer, mode: msg.mode as Mode });
        if (msg.t === "bye") {
          this.fail("The host ended the game.");
          return;
        }
        this.game.fromHost(msg);
      }
    };
    ch.onclose = () => {
      if (label !== "ev") return;
      if (this.role === "host") this.drop(p);
    };
  }

  private drop(p: Peer) {
    if (!this.peers.has(p.peer)) return;
    this.peers.delete(p.peer);
    const was = p.open;
    p.open = false;
    try {
      p.pc.close();
    } catch {
      /* already closed */
    }
    if (this.role === "host" && was) {
      this.game.guestLeft(p.id);
      this.advertise();
    }
  }

  private fail(text: string) {
    const wasGuest = this.role === "guest";
    this.leave();
    if (wasGuest) this.game.stop(text);
    this.onState({ kind: "error", text });
  }

  /* ── the game's view of the links ── */

  private sender(): Sender {
    const send = (ch: RTCDataChannel | null, data: string | ArrayBuffer) => {
      if (ch && ch.readyState === "open") {
        try {
          ch.send(data as string);
        } catch {
          /* a full buffer drops a frame; the next one carries on */
        }
      }
    };
    const byId = (id: number) => [...this.peers.values()].find((p) => p.id === id && p.open);
    return {
      toHost: (msg, fast) => {
        const p = this.hostPeer;
        if (p) send(fast ? p.st : p.ev, JSON.stringify(msg));
      },
      toAll: (msg, fast, except) => {
        const s = JSON.stringify(msg);
        for (const p of this.peers.values()) if (p.open && p.id !== except) send(fast ? p.st : p.ev, s);
      },
      toOne: (id, msg) => {
        const p = byId(id);
        if (p) send(p.ev, JSON.stringify(msg));
      },
      binAll: (buf) => {
        for (const p of this.peers.values()) if (p.open) send(p.ev, buf);
      },
      binOne: (id, buf) => {
        const p = byId(id);
        if (p) send(p.ev, buf);
      },
    };
  }

  private withdraw = () => {
    if (this.role !== "host") return;
    const body = JSON.stringify({ op: "unadvertise", peer: this.me, key: this.key });
    navigator.sendBeacon?.("/api/grove/signal", new Blob([body], { type: "application/json" }));
  };

  /** stop hosting or playing, and go back to the list */
  leave() {
    window.removeEventListener("pagehide", this.withdraw);
    const wasHost = this.role === "host";
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (this.role === "host") {
      const bye = JSON.stringify({ t: "bye" });
      for (const p of this.peers.values()) if (p.open && p.ev?.readyState === "open") p.ev.send(bye);
      this.game.stop();
    } else if (this.role === "guest") {
      if (this.hostPeer) this.sig(this.hostPeer.peer, "bye");
      this.game.stop();
    }
    for (const p of this.peers.values()) {
      try {
        p.pc.close();
      } catch {
        /* already closed */
      }
    }
    this.peers.clear();
    this.hostPeer = null;
    this.role = "idle";
    if (wasHost) void this.call({ op: "unadvertise" });
    if (this.live) this.onState({ kind: "ready" });
  }

  close() {
    this.leave();
    if (this.poller) clearInterval(this.poller);
    this.poller = null;
    this.live = false;
    this.onState({ kind: "off" });
  }
}
