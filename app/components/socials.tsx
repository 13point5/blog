import { IconBrandGithub, IconBrandLinkedin, IconBrandX } from "@tabler/icons-react";
import { Link } from "@/components/ui/link";

const profiles = [
  { name: "X", href: "https://x.com/27upon2", Icon: IconBrandX },
  { name: "GitHub", href: "https://github.com/13point5", Icon: IconBrandGithub },
  { name: "LinkedIn", href: "https://www.linkedin.com/in/13point5", Icon: IconBrandLinkedin },
];

export function Socials() {
  return (
    <nav aria-label="Social profiles" className="profiles">
      {profiles.map(({ name, href, Icon }) => (
        <Link key={name} href={href} variant="muted" aria-label={name}>
          <Icon size={23} stroke={1.8} aria-hidden="true" />
        </Link>
      ))}
    </nav>
  );
}
