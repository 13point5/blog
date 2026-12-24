import Link from "next/link";

export default function NotFound() {
  return (
    <div className="tower-page">
      <span className="newel" data-newel aria-hidden="true" />
      <header className="land title-land" data-land data-perch>
        <h1 data-letters>The staircase moved</h1>
        <p>There&apos;s no page here any more, or there never was.</p>
      </header>
      <Link href="/" className="land post-land" data-land data-perch>
        <span className="post-land-title font-heading">Back to the start</span>
      </Link>
      <Link href="/blog" className="land post-land" data-land data-perch>
        <span className="post-land-title font-heading">All the posts</span>
      </Link>
    </div>
  );
}
