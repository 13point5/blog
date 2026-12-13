import { useRef, useState, useLayoutEffect } from "preact/hooks";
import type { ComponentChildren } from "preact";
import { ArrowRight, Moon, Star, Sun, X, Sprite } from "./icons";
import type { IconName } from "../pixel/icons";
import { student } from "./art/characters";
import { prompts } from "../editor/prompts";
import { InkSpell } from "./ink-spell";
import { emptyQuest, pageCount, roles, rooms, spots, type Quest, type Room, type Target } from "./map";

export type Card = Target | "journal" | "help" | "books" | "reset";
export type Book = { title: string; slug: string };

type Props = {
  card: Card;
  quest: Quest;
  room: Room;
  books: Book[];
  save: (changes: Partial<Quest>) => void;
  goTo: (target: Target) => void;
  close: () => void;
  open: (card: Card) => void;
};

function Note({ icon, title, badge, children }: {
  badge?: IconName;
  icon: IconName | "mage";
  title: string;
  children: ComponentChildren;
}) {
  return (
    <>
      {icon === "mage" ? (
        <div className="portrait" aria-hidden>
          <Sprite sprite={student(0)} size={80}/>
          {badge && <Sprite className="portrait-badge" name={badge} size={37} />}
        </div>
      ) : (
        <Sprite className="card-art" name={icon} size={64} />
      )}
      <h2 aria-live="polite" id="quest-title">{title}</h2>
      {children}
    </>
  );
}

const drawing = ["/\\___/\\", "( o,o )", "/)   (\\", ' "_ _" '];

function AlignOwl({ solve }: { solve: () => void }) {
  const [shifts, setShifts] = useState([1, 0, -1, 1]);

  function shift(index: number) {
    const next = shifts.map((value, i) => i === index ? (value === 1 ? -1 : value + 1) : value);
    if (next.every((offset) => offset === 0)) solve();
    else setShifts(next);
  }

  return (
    <Note icon="quill" title="The crooked drawing">
      <p>The quill tried to draw Pip. Tap the crooked lines to center them under the little gold star.</p>
      <div className="ascii-puzzle">
        <span aria-hidden>✦</span>
        {drawing.map((line, i) => (
          <button key={line} onClick={() => shift(i)}
            aria-label={`Line ${i + 1}, ${["left", "centered", "right"][shifts[i] + 1]}. Shift line`}>
            <span style={{ transform: `translateX(${shifts[i] * 1.5}ch)` }}>{line}</span>
          </button>
        ))}
      </div>
    </Note>
  );
}

const sky = [
  { name: "Moon", icon: Moon },
  { name: "Star", icon: Star },
  { name: "Sun", icon: Sun },
];

function StarDial({ solve }: { solve: () => void }) {
  const [sequence, setSequence] = useState<number[]>([]);
  function press(i: number) {
    const next = sequence.length === 3 ? [i] : [...sequence, i];
    if (next.join("") === "201") solve();
    else setSequence(next);
  }
  return (
    <Note icon="key" title="The star dial">
      <p>Cast Starbind. Touch the three symbols in the order the telescope showed you.</p>
      <div className="star-dial">
        {sky.map(({ name, icon: Icon }, i) => (
          <button key={name} aria-label={name} onClick={() => press(i)}><Icon /></button>
        ))}
      </div>
      <p className="dial-status" aria-live="polite">
        {sequence.length === 3 ? "The stars scatter. Try again." :
          sequence.map((i) => sky[i].name).join(" · ") || "Choose a symbol"}
      </p>
    </Note>
  );
}

function CardBody({ card, quest, books, goTo, room, save, open, close }: Props) {
  const count = pageCount(quest);
  const visit = (target: Target, label = spots[target].label) =>
    <button className="quest-action" onClick={() => goTo(target)}>{label} <ArrowRight size={17} /></button>;

  switch (card) {
    case "help":
      return (
        <Note icon="lantern" title="How to play">
          <p>Help Pip recover three pages. Each room has one.</p>
          <p>Tap a glint to walk over and use your wand. Walk freely with the arrows or WASD. Press E to interact and Space to cast.</p>
          <p>Tap a doorway to climb. To turn the stairs yourself, cast at the circular arrow on the landing.</p>
          <button className="quest-action" onClick={() => open("journal")}>Open journal</button>
        </Note>
      );
    case "journal": {
      const badges = { Writer: "quill", Researcher: "potion", Explorer: "lantern" } as const;
      const destinations: [Target, string][] = {
        library: [["pip", "Pip"], ["desk", "Writing desk"], ["cellar", rooms.cellar], ["archive", rooms.archive]],
        cellar: [["crystal", "Moon crystal"], ["flower", "Starflower"], ["brew", "Cauldron"], ["return", rooms.library]],
        archive: [["telescope", "Telescope"], ["globe", "Star dial"], ["mirror", "Mirror"], ["return", rooms.library]],
      }[room] as [Target, string][];
      return (
        <Note icon={quest.bound ? "mage" : "scroll"} title={quest.bound ? "Library card" : "Pip’s lost pages"}
          badge={quest.role && badges[quest.role]}>
          {quest.bound ? (
            <>
              <div className="role-title">✦ Keeper of the stacks · {quest.role} ✦</div>
              <p>“One last spell, just for you. Touch the tallest tower on the <a href="/">homepage</a> to cast Starfall.”</p>
            </>
          ) : (
            <ul className="chapter-list">
              <li>{quest.desk ? "✓" : "◇"} Mend the owl at the desk</li>
              <li>{quest.potion ? "✓" : "◇"} Brew ink in the cellar</li>
              <li>{quest.role ? "✓" : "◇"} Wake the mirror in the archive</li>
            </ul>
          )}
          {count === 3 && !quest.bound && <p>Bring the pages back to Pip.</p>}
          <div className="quick-travel">
            {destinations.map(([id, label]) =>
              <button key={id} onClick={() => goTo(id)}>{label}</button>
            )}
          </div>
          <button className="quest-action" onClick={() => open("books")}>Browse the shelves</button>
          {quest.bound && <button className="quiet-action" onClick={() => open("reset")}>Play again</button>}
        </Note>
      );
    }
    case "reset":
      return (
        <Note icon="scroll" title="Start over?">
          <p>The pages will scatter again and your library card will be cleared on this device.</p>
          <button className="quest-action" onClick={() => {
            save(emptyQuest);
            close();
          }}>Start a new quest</button>
          <button className="quiet-action" onClick={close}>Keep my progress</button>
        </Note>
      );
    case "books":
      return (
        <Note icon="book" title="Sriraam’s shelf">
          {books.map((book) => <a className="quest-action" href={`/blog/${book.slug}/`} key={book.slug}>{book.title} →</a>)}
          <a className="quiet-action" href="/about/">About Sriraam →</a>
        </Note>
      );
    case "pip":
      if (quest.bound) return (
        <Note icon="chest" title="Keeper of the stacks">
          <p>“My book opens again! You’re a keeper of the stacks now, {quest.role}. Take this library card. There’s a secret tucked inside.”</p>
          <button className="quest-action" onClick={() => open("journal")}>See my card</button>
        </Note>
      );
      return (
        <Note icon="owl" title="Pip, the librarian">
          <p>{count === 0
            ? "“Three pages flew out of my book. It won’t open without them! One landed on the desk. The others went up the stairs.”"
            : !quest.desk
              ? "“I can see the quill scribbling at the desk. Can you make out what it’s drawing?”"
              : !quest.potion
                ? "“There’s a blank page in the cellar. I wonder what kind of ink would show up on it.”"
                : "“One page left! Look for a mirror, all the way up in the archive.”"}</p>
          {!quest.desk ? visit("desk", "Look at the drawing") :
            !quest.potion ? visit("cellar") :
            visit("archive")}
          <button className="quiet-action" onClick={() => open("books")}>Browse the shelves</button>
        </Note>
      );
    case "desk":
      if (quest.bound && quest.role) return (
        <Note icon="quill" title="A page of your own">
          <p>Pip has left a question in the margin.</p>
          <blockquote>“{prompts[quest.role]}”</blockquote>
          <a className="quest-action" href={"/write/#" + quest.role.toLowerCase()}>Take up the quill <ArrowRight size={17}/></a>
          <a className="quiet-action" href="/blog/vibe-rl/">Read the Vibe RL essay →</a>
        </Note>
      );
      if (!quest.desk) return <AlignOwl solve={() => save({ desk: true })} />;
      return (
        <Note icon="book" title="A page in perfect alignment">
          <pre className="aligned-owl" aria-label="A neatly aligned drawing of Pip">{drawing.join("\n")}</pre>
          <p>The owl blinks and hops off the page. Sriraam once trained a model to line up ASCII diagrams like this one.</p>
          <a href="/blog/vibe-rl/" className="quest-action">Read the Vibe RL essay →</a>
          <button className="quiet-action" onClick={close}>Keep exploring</button>
        </Note>
      );
    case "fire":
      return (
        <Note icon="lantern" title="A note in the fireplace">
          <p>In the soot, someone has written the same line you’ll find at the foot of this blog.</p>
          <blockquote>“What I cannot create, I do not understand.”</blockquote>
          <p>Richard Feynman</p>
        </Note>
      );
    case "flower":
    case "crystal":
      return (
        <Note icon="potion" title={card === "flower" ? "Starflower" : "Moon crystal"}>
          <p>{card === "flower" ? "A single pink petal floats into your pocket." : "The crystal sheds a few grains of blue dust."}</p>
          {quest.flower && quest.crystal ? visit("brew", "Brew revealing ink") :
            quest.flower ? visit("crystal", "Find the crystal") : visit("flower", "Find the flower")}
        </Note>
      );
    case "brew":
      if (quest.crystal && quest.flower && !quest.potion) return (
        <Note icon="potion" title="A spell for the ink">
          <p>Trace a star to stir the ink. Drag your wand from 1 to 5 or tap the numbers in order.</p>
          <InkSpell solve={() => save({ potion: true })} />
        </Note>
      );
      if (!quest.potion) return (
        <Note icon="potion" title="Revealing ink">
          <p>A blank page is floating in the cauldron. To reveal the words, find moon crystal dust and a starflower petal.</p>
          {quest.crystal ? visit("flower") : visit("crystal")}
        </Note>
      );
      return (
        <Note icon="scroll" title="A page in invisible ink">
          <p>A model found a way to earn a perfect reward by stacking all the boxes vertically. Which part of a good diagram was the grader missing?</p>
          <a href="/blog/vibe-rl/#6-reward-hacking" className="quest-action">Read about reward hacking →</a>
          <button className="quiet-action" onClick={() => goTo("return")}>Return to the library</button>
        </Note>
      );
    case "telescope":
      return (
        <Note icon="lantern" title="A message in the sky">
          <p>Three lights blink in sequence. Remember the order.</p>
          <div className="star-clue"><Sun /> Sun <Moon /> Moon <Star /> Star</div>
          {quest.stars ? visit("mirror") : visit("globe", "Go to the star dial")}
        </Note>
      );
    case "globe":
      if (!quest.stars) return <StarDial solve={() => save({ stars: true })} />;
      return (
        <Note icon="key" title="Starbind">
          <p>The dial turns. A beam of starlight hits the mirror, and your reflection steps into view.</p>
          {visit("mirror", "Look into the mirror")}
        </Note>
      );
    case "mirror":
      if (!quest.stars) return (
        <Note icon="key" title="A sleeping mirror">
          <p>The mirror is dark. Its frame bears three symbols, and the telescope is pointed at the same stars.</p>
          {visit("telescope", "Look through the telescope")}
        </Note>
      );
      if (!quest.role) return (
        <Note icon="scroll" title="Mirror of Tomorrows">
          <p>The glass ripples. A voice asks, “Who do you want to become?”</p>
          {roles.map(role => <button key={role} className="quest-action" onClick={() => save({ role })}>{role}</button>)}
        </Note>
      );
      return (
        <Note icon="scroll" title={`The ${quest.role}’s page`}>
          <p>{{
            Writer: "You see a stranger on a train, so absorbed in something you wrote that they’ve missed their stop.",
            Researcher: "You see yourself looking at a result that makes no sense. You’re grinning. There’s a new question to ask.",
            Explorer: "You see a path beyond the last line on the map. Your boots are muddy and your notebook is full.",
          }[quest.role]}</p>
          <p>A page slips out of the frame.</p>
          {visit("return", "Return to the library")}
        </Note>
      );
  }
}

export function GameCard(props: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  useLayoutEffect(() => { ref.current!.scrollTop = 0; }, [props.card]);

  return (
    <dialog ref={ref} className="game-card" aria-labelledby="quest-title" onCancel={props.close}
      onClick={event => {
        if (event.currentTarget !== event.target) return;
        const box = event.currentTarget.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right ||
            event.clientY < box.top || event.clientY > box.bottom) props.close();
      }}>
      <button className="close-card" aria-label="Close" onClick={props.close}><X size={20} /></button>
      <CardBody {...props} />
    </dialog>
  );
}
