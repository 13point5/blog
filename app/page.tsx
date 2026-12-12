import { Link } from "@/components/ui/link";
import { Castle } from "./components/castle";
import { Socials } from "./components/socials";
import WorkSection from "./components/work-section";

export default function Home() {
  return (
    <>
      <section className="landscape">
        <Castle />
        <div className="shell">
          <div className="intro">
            <h1>Hi, I’m Sriraam.</h1>
            <p>
              I’m an applied researcher at{" "}
              <Link href="https://www.chakra.dev/">Chakra Labs</Link>,
              building RL environments and data for post-training.
              I write about how people and machines learn.
            </p>
            <Socials />
          </div>
        </div>
      </section>
      <WorkSection />
    </>
  );
}
