export interface Post {
  slug: string;
  title: string;
  summary: string;
  date: string;
}

/** Everything the game says about the real site lives here, so it is easy to update. */
export const ABOUT = {
  intro: "Applied Researcher on the post-training team at Chakra Labs, building RL environments for foundation labs. Studied Learning Science at Harvard.",
  work: { label: "Chakra Labs", href: "https://www.chakra.dev/" },
};

export const RESEARCH = [
  "Sample efficiency",
  "Continual learning",
  "Human simulation",
  "Mech interp + RL",
  "World models and neural RL envs",
  "Sycophancy and adaptive reasoning",
];

export const PROJECTS = [
  {
    title: "ascii-align-env",
    text: "An RL environment that teaches a small model to line up ASCII diagrams.",
    href: "https://github.com/13point5/ascii-align-env",
    post: "vibe-rl",
  },
];

export const LIKES = [
  { icon: "hat", name: "Hogwarts", text: "Hence the towers, the owl and the suspicious chest." },
  { icon: "star", name: "Anime", text: "Best watched with the lamps low." },
  { icon: "letter", name: "K-dramas", text: "One more episode. Then one more." },
];

export const LINKS = [
  { label: "X", handle: "@27upon2", href: "https://x.com/27upon2" },
  { label: "GitHub", handle: "13point5", href: "https://github.com/13point5" },
  { label: "LinkedIn", handle: "13point5", href: "https://www.linkedin.com/in/13point5" },
];
