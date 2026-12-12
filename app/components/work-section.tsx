import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ChevronDown } from "lucide-react";
import { Link as TextLink } from "@/components/ui/link";
import { notes } from "@/content/notes";
import { getBlogPosts } from "@/app/blog/utils";
import { BlogPostItem } from "./blog-post-item";

export default function WorkSection() {
  const posts = getBlogPosts();
  const upcoming = notes.filter((note) => !posts.some((post) => post.slug === note.slug));

  return (
    <section id="blog" className="writing-index" aria-labelledby="writing">
      <div className="index-heading">
        <h2 id="writing">Writing</h2>
        <Link href="/blog">All posts <ArrowRight size={16} /></Link>
      </div>
      {posts.slice(0, 5).map(({ slug, metadata }) => (
        <BlogPostItem key={slug} slug={slug} metadata={metadata} />
      ))}
      {upcoming.map(({ slug, title, icon, preview, link }) => (
        <details key={slug} className="writing-note">
          <summary className="index-row">
            <Image src={`/art/${icon}.webp`} alt="" width={48} height={48} className="item-art" unoptimized />
            <span className="item-title">{title}</span>
            <span className="item-meta">In the works</span>
            <ChevronDown className="item-arrow" size={18} aria-hidden />
          </summary>
          <div className="note-preview">
            <p>{preview}</p>
            {link && <TextLink href={link.href}>{link.label}</TextLink>}
          </div>
        </details>
      ))}
    </section>
  );
}
