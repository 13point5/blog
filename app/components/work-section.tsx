import Link from "next/link";
import { Posts } from "./posts";

export default function WorkSection() {
  return (
    <section id="writing" className="writing">
      <div className="writing-heading">
        <h2>Writing</h2>
        <Link href="/writing" className="link-default">All posts</Link>
      </div>
      <Posts limit={5} />
    </section>
  );
}
