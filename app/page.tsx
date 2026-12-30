import Bio from "@/content/bio.mdx";
import Research from "@/content/research.mdx";
import WorkSection from "./components/work-section";

export default function Home() {
  return (
    <div className="paper-width home">
      <h1 className="sr-only">Sriraam</h1>
      <Bio />
      <WorkSection />
      <Research />
    </div>
  );
}
