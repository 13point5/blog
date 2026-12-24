import Bio from "@/content/bio.mdx";
import { getBlogPosts } from "./blog/utils";
import { Landing } from "./tower/landing";
import { OwlSays } from "./tower/tower";

export default function Home() {
  return (
    <div className="tower-page">
      <span className="newel" data-newel aria-hidden="true" />
      <section className="land bio" data-land>
        <Bio />
      </section>
      <section className="owl-spot" aria-label="The owl">
        <div className="land" data-land>
          <span className="perch" data-perch />
        </div>
        <OwlSays />
      </section>
      {getBlogPosts().map((post) => (
        <Landing key={post.slug} {...post} />
      ))}
    </div>
  );
}
