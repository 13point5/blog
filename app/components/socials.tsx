import { Link } from "@/components/ui/link";

const profiles = [
  {
    name: "Twitter", href: "https://x.com/27upon2",
    path: "M4 4l5-.4L21 21h-5ZM4 21l6.5-7.6M14 10l6-7",
  },
  {
    name: "GitHub", href: "https://github.com/13point5",
    path: "M9 21v-2q-4 1-5-2l-2-2m7 3q-.1-2 1-3Q2 14 4 8l1-2V2q2 0 5 2 2-.6 5 0l4-2v4q6 8-5 9 1 1 1 3v3",
  },
  {
    name: "LinkedIn", href: "https://www.linkedin.com/in/13point5",
    path: "M3 3Q11 2 21 3l.3 18-18 .3ZM7 10v7M7 6v.6M11 10v7m0-4q1-4 4-3 2 0 2 3v4",
  },
];

export function Socials() {
  return (
    <nav aria-label="Social profiles" className="profiles">
      {profiles.map(({ name, href, path }) => (
        <Link key={name} href={href} aria-label={name}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"
            stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d={path} />
          </svg>
        </Link>
      ))}
    </nav>
  );
}
