"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { ABOUT, LIKES, LINKS, PROJECTS, RESEARCH, type Post } from "./content";
import { SKINS, type Game, type MiniView, type Panel, type View } from "./engine/game";
import { DUST_TOTAL, ROOMS, type RoomId } from "./engine/rooms";
import { EMBERS, EMBERS_NEEDED, purse, type MiniId, type SkinId } from "./engine/save";
import { MINIS } from "./engine/story";

/* eslint-disable @next/next/no-img-element -- tiny pixel icons must not be resampled */
export function Icon({ name, size = 24, dim }: { name: string; size?: number; dim?: boolean }) {
  return <img src={`/play/i_${name}.png`} width={size} height={size} alt="" className="lw-px" style={dim ? { filter: "grayscale(1) brightness(.45)" } : undefined} />;
}

const Stars = ({ n, size = 28 }: { n: number; size?: number }) => (
  <span className="lw-stars" role="img" aria-label={`${n} of 3 stars`}>
    {[1, 2, 3].map((i) => (
      <Icon key={i} name="star" size={size} dim={i > n} />
    ))}
  </span>
);

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function DialogBox({ game, dialog }: { game: Game; dialog: NonNullable<View["dialog"]> }) {
  const { line, choices } = dialog;
  const [n, setN] = useState(() => (calm() ? line.text.length : 0));
  const done = n >= line.text.length;

  useEffect(() => {
    if (done) return;
    const id = setTimeout(() => {
      setN(n + 2);
      if (n % 6 === 0 && line.who) game.sound.sfx("blip");
    }, 28);
    return () => clearTimeout(id);
  }, [n, done, game, line.who]);

  const next = () => {
    game.sound.unlock();
    if (!done) setN(line.text.length);
    else if (!choices.length) game.advance();
  };

  return (
    <div className="lw-dialog" onClick={next}>
      {line.face && <img src={`/play/p_${line.face}.png`} width={80} height={80} alt="" className="lw-px lw-face" />}
      <div className="lw-say">
        {line.who && <strong>{line.who}</strong>}
        <p>
          <span className="sr-only" aria-live="polite">{line.text}</span>
          <span aria-hidden="true">
            {line.text.slice(0, n)}
            <span style={{ opacity: 0 }}>{line.text.slice(n)}</span>
          </span>
        </p>
        {done && choices.length > 0 ? (
          <div className="lw-row">
            {choices.map((c, i) => (
              <button
                key={c.label}
                className={`lw-btn ${i ? "" : "primary"}`}
                onClick={(e) => {
                  e.stopPropagation();
                  game.choose(i);
                }}
              >
                {c.label}
              </button>
            ))}
          </div>
        ) : (
          <button
            className="lw-next"
            onClick={(e) => {
              e.stopPropagation();
              next();
            }}
          >
            {done ? "Next" : "Skip"}
          </button>
        )}
      </div>
    </div>
  );
}

export function MiniHudBar({ game, mini, title, pad, touch }: { game: Game; mini: MiniView; title: string; pad?: string; touch: HTMLAttributes<HTMLElement> }) {
  const h = mini.hud;
  if (!h) return null;
  return (
    <>
      <div className="lw-minibar">
        <button className="lw-btn small" onClick={() => game.leaveMini()}>
          Leave
        </button>
        {h.hearts && (
          <span className="lw-hearts" role="img" aria-label={`${h.hearts[0]} of ${h.hearts[1]} lives`}>
            {Array.from({ length: h.hearts[1] }, (_, i) => (
              <Icon key={i} name="ember" size={20} dim={i >= h.hearts![0]} />
            ))}
          </span>
        )}
        {h.time !== undefined && <span className={h.time < 10 ? "lw-hot" : ""}>{Math.max(0, h.time)}s</span>}
      </div>
      <div className="lw-minidock" data-pad={pad ? "1" : "0"} {...(pad ? touch : {})}>
        <h2>{title}</h2>
        {h.progress && (
          <div className="lw-bar" role="progressbar" aria-valuenow={h.progress[0]} aria-valuemax={h.progress[1]} aria-label="Progress">
            {Array.from({ length: h.progress[1] }, (_, i) => (
              <i key={i} data-on={i < h.progress![0] ? "1" : "0"} />
            ))}
          </div>
        )}
        <p>{h.text}</p>
        {mini.buttons.length > 0 && (
          <div className="lw-row">
            {mini.buttons.map((b) => (
              <button key={b.id} className={`lw-btn ${b.primary ? "primary" : ""}`} onClick={() => game.pressMini(b.id)}>
                {b.label}
              </button>
            ))}
          </div>
        )}
        {pad && <p className="lw-pad">{pad}</p>}
      </div>
    </>
  );
}

export function MiniCard({ game, mini }: { game: Game; mini: MiniView }) {
  const info = MINIS[mini.id];
  const best = game.getView().save.stars[mini.id] ?? 0;
  return (
    <div className="lw-veil">
      <section className="lw-card" role="dialog" aria-label={info.title}>
        {mini.stage === "intro" && (
          <>
            <h2>{info.title}</h2>
            <p>{info.how}</p>
            {best > 0 && <p className="lw-dim">Your best: <Stars n={best} size={20} /></p>}
            <div className="lw-row">
              <button autoFocus className="lw-btn primary big" onClick={() => game.beginMini()}>
                Start
              </button>
              <button className="lw-btn" onClick={() => game.leaveMini()}>
                Not now
              </button>
            </div>
          </>
        )}
        {mini.stage === "won" && (
          <>
            <h2>{mini.id === "boss" ? "The Mimic falls!" : "You did it!"}</h2>
            <Stars n={mini.stars} size={44} />
            <p>{mini.gained ? `+${mini.gained} stardust` : "No new stardust. You already had these stars."}</p>
            <div className="lw-row">
              <button autoFocus className="lw-btn primary big" onClick={() => game.claimMini()}>
                Continue
              </button>
            </div>
          </>
        )}
        {mini.stage === "lost" && (
          <>
            <h2>So close!</h2>
            <p>{info.tip}</p>
            <div className="lw-row">
              <button autoFocus className="lw-btn primary big" onClick={() => game.beginMini()}>
                Try again
              </button>
              {mini.losses >= 2 ? (
                <button className="lw-btn" onClick={() => game.claimMini()}>
                  Let Quill help
                </button>
              ) : (
                <button className="lw-btn" onClick={() => game.leaveMini()}>
                  Leave
                </button>
              )}
            </div>
            {mini.losses >= 2 && <p className="lw-dim">The owl will win this one for you. No stars, no shame.</p>}
          </>
        )}
      </section>
    </div>
  );
}

function Sheet({ title, game, children, back }: { title: string; game: Game; children: ReactNode; back?: Panel }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const was = document.activeElement as HTMLElement | null;
    // With a mouse and keyboard, start typing at once. On phones that would pop up the keyboard.
    const input = matchMedia("(pointer: fine)").matches ? ref.current?.querySelector("input") : null;
    (input ?? ref.current)?.focus();
    return () => was?.focus?.();
  }, []);
  return (
    <div className="lw-veil sheet" onClick={(e) => e.target === e.currentTarget && game.open(null)}>
      <section ref={ref} className="lw-sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        <header>
          <h2>{title}</h2>
          {back && (
            <button className="lw-btn small" onClick={() => game.open(back)}>
              Back
            </button>
          )}
          <button className="lw-btn small" onClick={() => game.open(null)}>
            Close
          </button>
        </header>
        <div className="lw-scroll">{children}</div>
      </section>
    </div>
  );
}

const day = (d: string) => new Date(`${d}T00:00`).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

function PostRow({ p, game, read }: { p: Post; game: Game; read: boolean }) {
  return (
    <Link className="lw-item" href={`/blog/${p.slug}`} onClick={() => game.readPost(p.slug)}>
      <Icon name="letter" size={32} />
      <span>
        <b>{p.title}</b>
        <small>{p.summary}</small>
        <small className="lw-dim">
          {day(p.date)}
          {!read && " · +3 stardust for reading"}
        </small>
      </span>
    </Link>
  );
}

const Out = ({ href, title, text, icon }: { href: string; title: string; text: string; icon: string }) => (
  <a className="lw-item" href={href} target="_blank" rel="noreferrer">
    <Icon name={icon} size={32} />
    <span>
      <b>{title}</b>
      <small>{text}</small>
    </span>
  </a>
);

export function Panels({ game, view, panel, posts }: { game: Game; view: View; panel: Panel; posts: Post[] }) {
  const s = view.save;
  const [q, setQ] = useState("");
  const [sure, setSure] = useState(false);

  if (panel === "find") {
    const has = (...t: string[]) => t.join(" ").toLowerCase().includes(q.trim().toLowerCase());
    const pages: [Panel, string, string, string][] = [
      ["about", "About", "Who lives here", "hat"],
      ["research", "Research interests", RESEARCH.join(", "), "cryst"],
      ["projects", "Fun projects", PROJECTS.map((p) => p.title).join(", "), "mush"],
      ["hello", "Say hi", "X, GitHub, LinkedIn", "feather"],
      ["likes", "Favourite things", LIKES.map((l) => l.name).join(", "), "berry"],
    ];
    const hits = posts.filter((p) => has(p.title, p.summary, "blog post"));
    const found = pages.filter(([, a, b]) => has(a, b));
    return (
      <Sheet title="Find" game={game}>
        <input className="lw-input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the school" aria-label="Search" />
        {hits.length > 0 && <h3>Blog posts</h3>}
        {hits.slice(0, q ? 20 : 5).map((p) => (
          <PostRow key={p.slug} p={p} game={game} read={s.read.includes(p.slug)} />
        ))}
        {found.length > 0 && <h3>Pages</h3>}
        {found.map(([id, a, b, icon]) => (
          <button key={id} className="lw-item" onClick={() => game.open(id)}>
            <Icon name={icon} size={32} />
            <span>
              <b>{a}</b>
              <small>{b}</small>
            </span>
          </button>
        ))}
        {!hits.length && !found.length && <p>Nothing by that name. Try a shorter word.</p>}
        <Link className="lw-plain" href="/">
          Go to the plain site
        </Link>
      </Sheet>
    );
  }

  if (panel === "posts")
    return (
      <Sheet title="Blog posts" game={game}>
        {posts.map((p) => (
          <PostRow key={p.slug} p={p} game={game} read={s.read.includes(p.slug)} />
        ))}
        <p className="lw-dim">Your place in the game is saved while you read.</p>
      </Sheet>
    );

  if (panel === "about")
    return (
      <Sheet title="About" game={game} back="find">
        <p>{ABOUT.intro}</p>
        <Out href={ABOUT.work.href} title={ABOUT.work.label} text="The day job" icon="gem" />
        <button className="lw-btn" onClick={() => game.open("hello")}>
          Say hi
        </button>
      </Sheet>
    );

  if (panel === "research")
    return (
      <Sheet title="Research interests" game={game}>
        <p>Six lights turn slowly inside the crystal ball.</p>
        <ul className="lw-list">
          {RESEARCH.map((r) => (
            <li key={r}>
              <Icon name="cryst" size={28} />
              {r}
            </li>
          ))}
        </ul>
      </Sheet>
    );

  if (panel === "projects")
    return (
      <Sheet title="Fun projects" game={game}>
        {PROJECTS.map((p) => {
          const post = posts.find((x) => x.slug === p.post);
          return (
            <div key={p.title}>
              <Out href={p.href} title={p.title} text={p.text} icon="gem" />
              {post && <PostRow p={post} game={game} read={s.read.includes(post.slug)} />}
            </div>
          );
        })}
        <p className="lw-dim">The next bench is empty. Something is being built.</p>
      </Sheet>
    );

  if (panel === "likes")
    return (
      <Sheet title="Favourite things" game={game}>
        <ul className="lw-list">
          {LIKES.map((l) => (
            <li key={l.name}>
              <Icon name={l.icon} size={32} />
              <span>
                <b>{l.name}</b>
                <small>{l.text}</small>
              </span>
            </li>
          ))}
        </ul>
      </Sheet>
    );

  if (panel === "hello")
    return (
      <Sheet title="Say hi" game={game}>
        <p>Pick an owl. It knows the way.</p>
        {LINKS.map((l) => (
          <Out key={l.label} href={l.href} title={l.label} text={l.handle} icon="letter" />
        ))}
      </Sheet>
    );

  if (panel === "map")
    return (
      <Sheet title="Map" game={game}>
        <p className="lw-dim">Tap a place to go there now.</p>
        <div className="lw-map">
          {(Object.keys(ROOMS) as RoomId[]).map((id) => {
            const r = ROOMS[id];
            const open = game.canVisit(id);
            const here = view.room === id;
            const todo = view.quest.goals.some(([g]) => g === id);
            return (
              <button key={id} disabled={!open} aria-current={here ? "location" : undefined} onClick={() => game.travel(id)}>
                <img src={`/play/${id}.png`} alt="" className="lw-px" />
                <b>{open ? r.name : "???"}</b>
                <small>{open ? r.about : `Opens with ${EMBERS_NEEDED} embers`}</small>
                {here ? <em>You are here</em> : todo && open ? <em>Quest</em> : null}
              </button>
            );
          })}
        </div>
      </Sheet>
    );

  if (panel === "hats")
    return (
      <Sheet title="Nib's robes and hats" game={game}>
        <p className="lw-purse">
          <Icon name="dust" /> {purse(s)} stardust
        </p>
        {(Object.keys(SKINS) as SkinId[]).map((id) => {
          const k = SKINS[id];
          const own = s.skins.includes(id);
          const locked = id === "phoenix" && !own;
          return (
            <button key={id} className="lw-item" disabled={locked || (!own && purse(s) < k.cost)} onClick={() => game.buy(id)}>
              <span className="lw-swatch" style={{ background: `linear-gradient(135deg, ${k.ramp[0]} 33%, ${k.ramp[1]} 33% 66%, ${k.ramp[2]} 66%)` }} />
              <span>
                <b>{k.name}</b>
                <small>{s.skin === id ? "Wearing it" : own ? "Tap to wear" : locked ? "Not for sale. Light the phoenix" : `${k.cost} stardust`}</small>
              </span>
            </button>
          );
        })}
      </Sheet>
    );

  if (panel === "ending")
    return (
      <Sheet title="The lights are back" game={game}>
        <img src="/play/courtyard_lit.png" alt="The courtyard with every lantern lit and the phoenix awake" className="lw-px lw-wide" />
        <p>
          The Mimic was told to collect stars, so it did. It just stopped caring about the light. That really happened to me while training a small model:
          a perfect score, and terrible results.
        </p>
        {posts
          .filter((p) => p.slug === "vibe-rl")
          .map((p) => (
            <PostRow key={p.slug} p={p} game={game} read={s.read.includes(p.slug)} />
          ))}
        <button className="lw-btn primary" onClick={() => game.open(null)}>
          Keep exploring
        </button>
      </Sheet>
    );

  // bag
  const games = Object.keys(MINIS) as MiniId[];
  return (
    <Sheet title="Your bag" game={game}>
      <h3>Quest</h3>
      <p>{view.quest.title}</p>
      <div className="lw-embers" role="img" aria-label={`${s.embers.length} of 6 embers`}>
        {EMBERS.map((e) => (
          <Icon key={e} name="ember" size={36} dim={!s.embers.includes(e)} />
        ))}
      </div>
      <h3>Stardust</h3>
      <p>
        {purse(s)} to spend. {s.dust.length} of {DUST_TOTAL} sparkles found.
      </p>
      <button className="lw-btn" onClick={() => game.open("hats")}>
        Change robes
      </button>
      <h3>Best scores</h3>
      <ul className="lw-list">
        {games
          .filter((g) => s.stars[g] || (EMBERS as string[]).includes(g))
          .map((g) => (
            <li key={g}>
              <span>{MINIS[g].title}</span>
              <Stars n={s.stars[g] ?? 0} size={22} />
            </li>
          ))}
      </ul>
      {sure ? (
        <div className="lw-row">
          <button className="lw-btn" onClick={() => game.restart()}>
            Yes, erase my game
          </button>
          <button className="lw-btn" onClick={() => setSure(false)}>
            Keep it
          </button>
        </div>
      ) : (
        <button className="lw-plain" onClick={() => setSure(true)}>
          Start over
        </button>
      )}
    </Sheet>
  );
}
