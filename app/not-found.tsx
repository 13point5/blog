import { getPostCards } from "./blog/utils";
import { Stairs } from "./pixel/stairs";

export default function NotFound() {
  const post = getPostCards()[0];
  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-20 pb-24">
      <h1 className="text-4xl mb-2">The staircase moved</h1>
      <p className="text-foreground-muted mb-6">
        There&apos;s no page here any more, or there never was. These doors still work.
      </p>
      <Stairs
        doors={[
          { href: "/", title: "The front gate", note: "Home" },
          { href: "/blog", title: "The library", note: "All posts" },
          ...(post ? [{ href: `/blog/${post.slug}`, title: post.title, note: "Newest post" }] : []),
        ]}
      />
    </main>
  );
}
