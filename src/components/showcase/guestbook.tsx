"use client";

import { useRef, useState } from "react";
import { CircleAlert } from "lucide-react";
import { guestStore, useGuestFlowers } from "@/lib/guest-store";
import { GUEST_COLORS, GUEST_KINDS, NAME_MAX, NAME_PATTERN, type GuestFlower, type GuestKind } from "@/lib/guestbook";

const LABEL: Record<GuestKind, string> = {
  daisy: "Daisy",
  sunflower: "Sunflower",
  tulip: "Tulip",
  lavender: "Lavender",
  poppy: "Poppy",
};
const COLOR_NAME = ["Pink", "Orange", "Cream", "Lilac", "Peach"];

type Status = "idle" | "sending" | "done" | "cooldown" | "invalid" | "error";
const MESSAGE: Record<Status, string> = {
  idle: "",
  sending: "Planting…",
  done: "Planted, and already growing in the garden at the top of the page. Thank you for stopping by.",
  cooldown: "You planted one a moment ago. Come back in a few minutes for another.",
  invalid: "Add your name and pick a flower, then plant it.",
  error: "Couldn't plant that just now. Please try again.",
};

const NAME_ERROR = {
  missing: "Write your name so I know who stopped by.",
  bad: `Use letters, numbers, spaces, dots, apostrophes or hyphens, up to ${NAME_MAX} characters.`,
};
const FLOWER_ERROR = "Pick a flower to plant.";

type Errors = { name?: string; kind?: string };

/**
 * Visitors plant a flower, stored by /api/guestbook. The front is the voxel garden at the top
 * of the home page (VisitorGarden); here are the backs: who stopped by, and the planting slip.
 */
export function Guestbook() {
  const { flowers, loaded } = useGuestFlowers();
  const [name, setName] = useState("");
  // no flower is picked until the visitor picks one
  const [kind, setKind] = useState<GuestKind | null>(null);
  const [color, setColor] = useState<string>(GUEST_COLORS[0]);
  const [status, setStatus] = useState<Status>("idle");
  const [errors, setErrors] = useState<Errors>({});
  const nameRef = useRef<HTMLInputElement>(null);
  const picksRef = useRef<HTMLDivElement>(null);

  const plant = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    const next: Errors = {};
    if (!clean) next.name = NAME_ERROR.missing;
    else if (!NAME_PATTERN.test(clean) || clean.length > NAME_MAX) next.name = NAME_ERROR.bad;
    if (!kind) next.kind = FLOWER_ERROR;
    setErrors(next);
    if (next.name || next.kind) {
      setStatus("invalid");
      // send focus to the first thing to fix
      if (next.name) nameRef.current?.focus();
      else picksRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
      return;
    }
    setStatus("sending");
    try {
      const res = await fetch("/api/guestbook", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: clean, kind, color }),
      });
      const data: { flower?: GuestFlower; error?: string } = await res.json().catch(() => ({}));
      if (res.ok && data.flower) {
        guestStore.plant(data.flower);
        setName("");
        setKind(null);
        setStatus("done");
      } else if (data.error === "missing_name" || data.error === "bad_name") {
        setErrors({ name: data.error === "missing_name" ? NAME_ERROR.missing : NAME_ERROR.bad });
        setStatus("invalid");
        nameRef.current?.focus();
      } else setStatus(res.status === 429 ? "cooldown" : "error");
    } catch {
      setStatus("error");
    }
  };

  const named = flowers.filter((f) => f.name);
  const unnamed = flowers.length - named.length;
  const when = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

  return (
    <div className="gb">
      <div className="gb-field-col">
        {/* back: who has visited, newest first */}
        {loaded && named.length === 0 && <p className="gb-more">Nothing planted yet. Yours could be the first.</p>}
        {named.length > 0 && (
          <div className="gb-visitors">
            <h3 className="hp-subtitle">Who stopped by</h3>
            <ol className="ledger ledger-tight" aria-label="Recent visitors">
              {named.slice(0, 8).map((f) => (
                <li key={f.id} className="ledger-row">
                  <span className="ledger-when">{f.at ? when.format(new Date(f.at)) : ""}</span>
                  <span className="ledger-what gb-visitor">
                    <span
                      className="guest-dot"
                      aria-hidden="true"
                      style={{ background: f.kind === "sunflower" ? "var(--accent-3)" : f.color }}
                    />
                    <span className="ledger-role">{f.name}</span>
                    <span className="ledger-where">planted a {LABEL[f.kind].toLowerCase()}</span>
                  </span>
                </li>
              ))}
            </ol>
            {(named.length > 8 || unnamed > 0) && (
              <p className="gb-more">
                {named.length > 8 ? `and ${named.length - 8} more by name` : ""}
                {named.length > 8 && unnamed > 0 ? ", " : ""}
                {unnamed > 0 ? `${unnamed} planted without a name` : ""}
              </p>
            )}
          </div>
        )}
      </div>

      {/* back: the planting slip */}
      <form onSubmit={plant} className="label gb-form" noValidate>
        <div className="field" data-invalid={errors.name ? true : undefined}>
          <label htmlFor="guest-name" className="field-term">
            Your name
          </label>
          <div className="field-value">
            <input
              ref={nameRef}
              id="guest-name"
              className="guest-input"
              value={name}
              maxLength={NAME_MAX}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name) setErrors((er) => ({ ...er, name: undefined }));
              }}
              placeholder="e.g. Ana"
              autoComplete="given-name"
              required
              aria-required="true"
              aria-invalid={errors.name ? true : undefined}
              aria-describedby={errors.name ? "guest-name-error" : undefined}
            />
            {errors.name && (
              <p id="guest-name-error" className="gb-error">
                <CircleAlert className="gb-error-icon" aria-hidden="true" />
                {errors.name}
              </p>
            )}
          </div>
        </div>

        <fieldset
          className="field"
          data-invalid={errors.kind ? true : undefined}
          aria-describedby={errors.kind ? "guest-kind-error" : undefined}
        >
          <legend className="field-term gb-legend">Flower</legend>
          <div className="field-value">
            <div className="gb-picks" ref={picksRef}>
              {GUEST_KINDS.map((k) => (
                <button
                  type="button"
                  key={k}
                  className="gb-pick"
                  aria-pressed={kind === k}
                  onClick={() => {
                    setKind(k);
                    if (errors.kind) setErrors((er) => ({ ...er, kind: undefined }));
                  }}
                >
                  {LABEL[k]}
                </button>
              ))}
            </div>
            {errors.kind && (
              <p id="guest-kind-error" className="gb-error">
                <CircleAlert className="gb-error-icon" aria-hidden="true" />
                {errors.kind}
              </p>
            )}
          </div>
        </fieldset>

        <fieldset className="field" disabled={kind === "sunflower"}>
          <legend className="field-term gb-legend">Colour</legend>
          <div className="field-value">
            <div className="gb-swatches">
              {GUEST_COLORS.map((c, i) => (
                <button
                  type="button"
                  key={c}
                  className="guest-swatch"
                  style={{ background: c }}
                  data-active={color === c}
                  aria-pressed={color === c}
                  aria-label={COLOR_NAME[i]}
                  onClick={() => setColor(c)}
                />
              ))}
            </div>
            {kind === "sunflower" && <p className="gb-note">Sunflowers are always yellow.</p>}
          </div>
        </fieldset>

        <div className="gb-submit">
          <button type="submit" className="door door-primary" disabled={status === "sending"}>
            Plant it
          </button>
          <p className="gb-status" role="status" data-done={status === "done" || undefined} data-invalid={status === "invalid" || undefined}>
            {MESSAGE[status]}
            {status === "done" && (
              <>
                {" "}
                <a href="#garden" className="ink-link">
                  See it in the garden
                </a>
              </>
            )}
          </p>
        </div>
      </form>
    </div>
  );
}
