import Bio from "@/content/bio.mdx";
import Research from "@/content/research.mdx";
import WorkSection from "./components/work-section";

export default function Home() {
  return (
    <>
      <h1 className="sr-only">Sriraam</h1>
      <div className="prose">
        <Bio />
        <WorkSection />
        <Research />
      </div>
    </>
  );
}
