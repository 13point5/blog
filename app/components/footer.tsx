import { Socials } from "./socials";

export function Footer() {
  return (
    <footer className="paper-width ruled colophon">
      <figure>
        <blockquote>What I cannot create, I do not understand.</blockquote>
        <figcaption>— Richard Feynman</figcaption>
      </figure>
      <Socials />
    </footer>
  );
}
