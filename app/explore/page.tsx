import { getBlogPosts } from "@/app/blog/utils";
import { LibraryGame } from "./library-game";
import "@fontsource/pixelify-sans/latin-500.css";
import "./game.css";

export const metadata = {
  title: "The Wandering Library",
  description: "An enchanted pixel library hidden in Sriraam’s blog. Explore the stacks with Pip and a wand.",
};

export default function ExplorePage() {
  const books = getBlogPosts()
    .map(({ slug, metadata }) => ({ slug, title: metadata.title }));

  return <LibraryGame books={books} />;
}
