import { Castle } from "./castle";
import { Socials } from "./socials";

export function Footer() {
  return (
    <footer className="ruled colophon">
      <figure className="paper-width">
        <blockquote>“What I cannot create, I do not understand.”</blockquote>
        <figcaption>Richard Feynman</figcaption>
      </figure>
      <Socials />
      <Castle />
    </footer>
  );
}
