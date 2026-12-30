import { LibraryArt } from "@/app/components/post-art";
import { Posts } from "@/app/components/posts";

const title = "Writing";
const description = "Thoughts on AI, engineering, and development by 13point5.";

export const metadata = {
  title,
  description,
  alternates: { canonical: "/writing" },
  openGraph: { title, description, url: "/writing", type: "website", siteName: "sriraam" },
  twitter: { title, description, card: "summary_large_image" },
};

export default function WritingPage() {
  return (
    <div className="paper-width archive">
      <h1>Writing</h1>
      <LibraryArt />
      <section aria-label="All posts">
        <Posts />
      </section>
    </div>
  );
}
