import Link from "next/link";
import { Posts } from "./posts";

export default function WorkSection() {
  return (
    <>
      <header id="writing" className="section-heading">
        <h2>Writing</h2>
        <Link href="/writing" className="link-default">All posts</Link>
      </header>
      <Posts limit={5} />
    </>
  );
}
