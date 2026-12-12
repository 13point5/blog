import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Bio from "@/content/bio.mdx";

export const metadata = {
  title: "About",
  description: "Sriraam Raja, applied researcher at Chakra Labs.",
};

export default function AboutPage() {
  return (
    <section className="inner-page about">
      <div className="page-heading">
        <Image src="/art/books.webp" alt="" width={68} height={60} unoptimized />
        <h1>About me</h1>
      </div>
      <div className="biography">
        <Bio />
      </div>
      <Link className="library-invite" href="/explore">
        <Image src="/art/lantern.webp" alt="" width={32} height={44} unoptimized />
        Explore the castle
        <ArrowRight size={18} />
      </Link>
    </section>
  );
}
