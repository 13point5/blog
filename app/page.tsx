import WorkSection from "./components/work-section";
import Bio from "@/content/bio.mdx";
import { getPostCards } from "./blog/utils";
import { CastleNote, Hero } from "./pixel/hero";
import { Room } from "./pixel/room";
import { Cube } from "./pixel/toys/cube";

export default function Home() {
  const posts = getPostCards();
  return (
    <main className="pb-24">
      <Hero posts={posts} />
      <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-col gap-16">
        <section className="mt-2 flex items-center justify-between gap-10">
          <div className="home-bio max-w-[68ch]">
            <CastleNote posts={posts} />
            <Bio />
          </div>
          <div className="hidden lg:block shrink-0 -mr-6">
            <Cube bare />
          </div>
        </section>
        <WorkSection />
        <Room posts={posts} />
      </div>
    </main>
  );
}
