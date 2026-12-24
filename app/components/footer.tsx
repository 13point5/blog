import { Socials } from "./socials";
import { Cat } from "../pixel/cat";

export function Footer() {
  return (
    <footer className="relative mt-10 border-t-[3px] border-border bg-background-card">
      <Cat />
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 flex flex-col items-center justify-center gap-4">
        <figure className="flex flex-col items-center">
          <blockquote className="text-foreground-muted text-sm text-center">
            What I cannot create, I do not understand.
          </blockquote>
          <figcaption className="text-foreground-muted text-sm mt-1 self-end">
            - Richard Feynman
          </figcaption>
        </figure>
        <Socials />
      </div>
    </footer>
  );
}
