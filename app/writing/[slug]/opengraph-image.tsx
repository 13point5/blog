import { notFound } from "next/navigation";
import { cardSize, socialCard } from "@/app/components/social-card";
import { getPosts } from "@/app/writing/utils";

export const alt = "Article by Sriraam";
export const size = cardSize;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = getPosts().find((post) => post.slug === slug);
  if (!post) notFound();

  return socialCard({ page: "post", slug, title: post.metadata.title });
}
