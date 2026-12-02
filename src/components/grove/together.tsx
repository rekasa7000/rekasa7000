"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Swords, Users } from "lucide-react";
import { NAME_MAX, NAME_PATTERN } from "@/lib/guestbook";
import type { GroveApi, NetHud } from "./engine";
import { Lobby, type GameSide, type LobbyState, type Mode, type Room } from "./net";
import { CHAR } from "./spells";

/*
 * Playing the grove together: the lobby (find or host a game on this Wi-Fi), the list of
 * players while in one, and the note shown while you are down in versus.
 */

const NAME_KEY = "grove-name";
const MODE_NAME: Record<Mode, string> = { coop: "Co-op", versus: "Versus" };

const readName = () => {
  try {
    return localStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
};

export function useTogether(api: React.RefObject<GroveApi | null>) {
  const [state, setState] = useState<LobbyState>({ kind: "off" });
  const [rooms, setRooms] = useState<Room[]>([]);
  const [name, setNameRaw] = useState(readName);
  const [mode, setMode] = useState<Mode>("coop");
  const lobby = useRef<Lobby | null>(null);

  // the lobby talks to whichever game is running now
  const game = useMemo<GameSide>(
    () => ({
      hostStart: (m, n, send) => api.current?.net.hostStart(m, n, send),
      guestStart: (n, send) => api.current?.net.guestStart(n, send),
      stop: (reason) => api.current?.net.stop(reason),
      guestLeft: (id) => api.current?.net.guestLeft(id),
      fromGuest: (id, msg) => api.current?.net.fromGuest(id, msg),
      fromHost: (msg) => api.current?.net.fromHost(msg),
      fromHostBin: (buf) => api.current?.net.fromHostBin(buf),
    }),
    [api],
  );

  useEffect(() => () => lobby.current?.close(), []);

  const clean = name.trim().replace(/\s+/g, " ");
  const nameOk = clean.length > 0 && clean.length <= NAME_MAX && NAME_PATTERN.test(clean);

  const setName = useCallback(
    (v: string) => {
      setNameRaw(v);
      const c = v.trim().replace(/\s+/g, " ");
      try {
        localStorage.setItem(NAME_KEY, c);
      } catch {
        /* private windows refuse storage; the name just isn't remembered */
      }
      lobby.current?.setName(c);
      api.current?.net.setName(c);
    },
    [api],
  );

  const open = useCallback(() => {
    if (!lobby.current) lobby.current = new Lobby(game, setRooms, setState);
    void lobby.current.open(clean);
  }, [game, clean]);

  return {
    state,
    rooms,
    name,
    nameOk,
    mode,
    setMode,
    setName,
    open,
    host: () => nameOk && lobby.current?.host(mode),
    join: (peer: string) => nameOk && lobby.current?.join(peer),
    leave: () => lobby.current?.leave(),
  };
}

export type Together = ReturnType<typeof useTogether>;

/** in the intro card: find a game on this Wi-Fi, or host one */
export function TogetherPanel({ t, onPlay }: { t: Together; onPlay: () => void }) {
  const { state } = t;
  const played = useRef(false);

  // straight into the grove once a game starts
  useEffect(() => {
    const inGame = state.kind === "hosting" || state.kind === "joined";
    if (inGame && !played.current) {
      played.current = true;
      onPlay();
    }
    if (!inGame) played.current = false;
  }, [state.kind, onPlay]);

  if (state.kind === "off")
    return (
      <div className="grove-together">
        <p className="meta-label grove-label">Play together</p>
        <button type="button" className="grove-mode grove-together-open" onClick={t.open}>
          <Users className="w-5 h-5" />
          <b>Play with others on this Wi-Fi</b>
          <span>Co-op or versus, up to four players. Everyone has to be on the same network.</span>
        </button>
      </div>
    );

  const inGame = state.kind === "hosting" || state.kind === "joined";
  const busy = state.kind === "looking" || state.kind === "joining";
  return (
    <div className="grove-together">
      <p className="meta-label grove-label">Play together</p>

      {state.kind === "unavailable" ? (
        <p className="grove-together-note">{state.text}</p>
      ) : (
        <>
          <div className="grove-together-name">
            <label htmlFor="grove-name" className="grove-together-label">
              Your name
            </label>
            <input
              id="grove-name"
              className="grove-together-input"
              value={t.name}
              maxLength={NAME_MAX}
              onChange={(e) => t.setName(e.target.value)}
              placeholder="So the others know who you are"
              autoComplete="nickname"
              aria-invalid={t.name.length > 0 && !t.nameOk ? true : undefined}
              aria-describedby="grove-name-help"
            />
            <p id="grove-name-help" className="grove-together-help" data-invalid={t.name.length > 0 && !t.nameOk ? true : undefined}>
              {t.name.length > 0 && !t.nameOk
                ? `Letters, numbers, spaces, dots, apostrophes or hyphens, up to ${NAME_MAX}.`
                : "Needed to host or join."}
            </p>
          </div>

          {inGame ? (
            <div className="grove-together-live">
              <p>
                {state.kind === "hosting"
                  ? `Hosting ${MODE_NAME[state.mode].toLowerCase()} · ${state.players} of 4 playing`
                  : `In a ${MODE_NAME[state.mode].toLowerCase()} game`}
              </p>
              <button type="button" className="grove-together-leave" onClick={t.leave}>
                {state.kind === "hosting" ? "End the game" : "Leave"}
              </button>
            </div>
          ) : (
            <>
              <div className="grove-modes grove-modes-two" role="group" aria-label="Kind of game to host">
                <button type="button" className="grove-mode" aria-pressed={t.mode === "coop"} onClick={() => t.setMode("coop")}>
                  <Users className="w-5 h-5" />
                  <b>Co-op</b>
                  <span>Everyone against the grove.</span>
                </button>
                <button type="button" className="grove-mode" aria-pressed={t.mode === "versus"} onClick={() => t.setMode("versus")}>
                  <Swords className="w-5 h-5" />
                  <b>Versus</b>
                  <span>Spells hit players too. Most takedowns wins.</span>
                </button>
              </div>
              <button type="button" className="grove-together-host" onClick={() => t.host()} disabled={!t.nameOk || busy}>
                Host a {MODE_NAME[t.mode].toLowerCase()} game
              </button>

              <p className="grove-together-label">Games on this Wi-Fi</p>
              {t.rooms.length ? (
                <ul className="grove-rooms">
                  {t.rooms.map((r) => {
                    const full = r.players >= r.max;
                    return (
                      <li key={r.peer} className="grove-room">
                        <span className="grove-room-name">{r.name}</span>
                        <span className="grove-room-meta">
                          {MODE_NAME[r.mode]} · {r.players}/{r.max}
                        </span>
                        <button type="button" className="grove-room-join" onClick={() => t.join(r.peer)} disabled={!t.nameOk || full || busy}>
                          {full ? "Full" : "Join"}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="grove-together-note">
                  {state.kind === "looking" ? "Looking for games on this network…" : "No games on this Wi-Fi yet. Host one, or wait for a friend to."}
                </p>
              )}
            </>
          )}

          {state.kind === "joining" && <p className="grove-together-note">Connecting…</p>}
          {state.kind === "error" && (
            <p className="grove-together-note" role="alert" data-error>
              {state.text}
            </p>
          )}
        </>
      )}
    </div>
  );
}

/** in the grove: who is playing, and in versus their health and takedowns */
export function PlayersPanel({ net, onLeave }: { net: NetHud; onLeave: () => void }) {
  const versus = net.mode === "versus";
  const list = versus ? [...net.players].sort((a, b) => b.score - a.score) : net.players;
  return (
    <aside className="grove-players" aria-label="Players">
      <p className="grove-players-head">
        {versus ? "Versus" : "Co-op"} · {net.role === "host" ? "you're hosting" : "joined"}
      </p>
      <ol className="grove-players-list">
        {list.map((p) => (
          <li key={p.id} className="grove-player" data-me={p.me || undefined} data-down={!p.alive || undefined}>
            <span className="grove-player-dot" style={{ background: CHAR[p.char].color }} aria-hidden="true" />
            <span className="grove-player-name">
              {p.name || "Player"}
              {p.me && <span className="grove-player-you"> (you)</span>}
            </span>
            {versus && (
              <>
                <span className="grove-player-hp" aria-label={`${p.hp} health`}>
                  <span style={{ width: `${p.hp}%` }} />
                </span>
                <span className="grove-player-score" aria-label={`${p.score} takedowns`}>
                  {p.score}
                </span>
              </>
            )}
          </li>
        ))}
      </ol>
      <button type="button" className="grove-players-leave" onClick={onLeave}>
        {net.role === "host" ? "End game" : "Leave"}
      </button>
    </aside>
  );
}

/** versus: you are down for a few seconds */
export function DownNote({ down }: { down: NonNullable<NetHud["down"]> }) {
  return (
    <div className="grove-down" role="status">
      <b>You&apos;re down</b>
      <span>
        {down.by === "your own spell" ? "Your own spell caught you." : `${down.by || "Someone"} took you down.`} Back in {Math.max(1, Math.ceil(down.left))}.
      </span>
    </div>
  );
}
