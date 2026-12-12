import { getBlogPosts } from "@/app/blog/utils";
import { shareImage } from "@/app/og/share-image";
export { size } from "@/app/og/share-image";

export const alt = "Writing by Sriraam Raja";
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = getBlogPosts().find((post) => post.slug === slug);
  return shareImage(post?.metadata.title ?? "Writing", post?.metadata.author ?? "Sriraam Raja");
}
