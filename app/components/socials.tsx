import { IconBrandGithub, IconBrandLinkedin, IconBrandX } from "@tabler/icons-react";

const profiles = [
  { label: "GitHub", url: "https://github.com/13point5", icon: IconBrandGithub },
  { label: "X", url: "https://x.com/27upon2", icon: IconBrandX },
  { label: "LinkedIn", url: "https://www.linkedin.com/in/13point5", icon: IconBrandLinkedin },
];

export function Socials() {
  return (
    <div className="socials">
      {profiles.map(({ label, url, icon: Icon }) => (
        <a key={label} href={url} target="_blank" rel="noopener noreferrer" aria-label={label} title={label}>
          <Icon size={21} stroke={1.8} aria-hidden />
        </a>
      ))}
    </div>
  );
}
