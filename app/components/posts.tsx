import { getPosts } from "@/app/writing/utils";
import { PostItem } from "./post-item";

export function Posts({ limit }: { limit?: number }) {
  const posts = getPosts()
    .sort((a, b) => Date.parse(b.metadata.publishedAt) - Date.parse(a.metadata.publishedAt))
    .slice(0, limit);

  return (
    <div className="post-list">
      {posts.map(({ slug, metadata }) => (
        <PostItem key={slug} slug={slug} metadata={metadata} />
      ))}
    </div>
  );
}
