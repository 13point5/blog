import { library, postArt } from "@/lib/art/posts.mjs";

export function PostArt({ slug, icon = false }: { slug: string; icon?: boolean }) {
  return <InkDrawing art={postArt(slug, icon)} icon={icon} />;
}

export function LibraryArt() {
  return <InkDrawing art={library} />;
}

type Drawing = { viewBox: string; strokes: string[]; description?: string };

function InkDrawing({ art, icon = false }: { art: Drawing; icon?: boolean }) {
  return (
    <svg
      className={icon ? "post-icon" : "post-cover"}
      viewBox={art.viewBox}
      role={icon ? undefined : "img"}
      aria-hidden={icon || undefined}
      aria-label={art.description}
      stroke="currentColor"
      strokeWidth={icon ? 2.2 : 2}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    >
      {art.strokes.map((path) => <path key={path} d={path} />)}
    </svg>
  );
}
