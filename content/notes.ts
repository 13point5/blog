// Public notes for the homepage. Publishing a post with the same slug
// automatically replaces the note with the finished essay.
export const notes = [
  {
    slug: "gdpx",
    title: "Working on GDPx with SemiAnalysis",
    icon: "scroll",
    preview:
      "I worked on GDPx with SemiAnalysis at Chakra Labs. I want to write about what it took to turn real legal work into benchmark tasks.",
    link: {
      label: "Read the team’s write-up",
      href: "https://www.chakra.dev/journal/semianalysis-gdpx-legal",
    },
  },
  {
    slug: "rl-data-quality",
    title: "How I think about quality in RL data",
    icon: "potion",
    preview:
      "When the reward goes up, how do you know the model is getting better at the task? I ran into this while teaching a model to draw ASCII diagrams.",
    link: {
      label: "See what went wrong",
      href: "/blog/vibe-rl/#6-reward-hacking",
    },
  },
] as const;
