import { Resvg } from "@resvg/resvg-js";
import type { APIRoute } from "astro";
import { posts } from "../../blog/utils";
import { Grid } from "../../pixel/grid";
import { icons, paths } from "../../pixel/icons";
import { landscape, animateLake, height } from "../../pixel/landscape";

export function getStaticPaths() {
  const cards = [
    ["home", "Sriraam Raja"], ["writing", "Writing"], ["explore", "The Wandering Library"],
    ...posts.map(({slug, metadata}) => ["post-" + slug, metadata.title])
  ];
  return cards.map(([name, title]) => ({ params: {name}, props: {title} }));
}

// Reuse the exact same landscape as the footer. This runs once per build.
function lake(night: boolean) {
  const g = new Grid(600, height);
  animateLake(landscape(g.w, night), g, 1);
  const runs = new Map<number, string>();
  for (let y = 0; y < g.h; y++) {
    for (let x = 0; x < g.w;) {
      const color = g.at(x, y);
      let end = x + 1;
      while (end < g.w && g.at(end, y) === color) end++;
      runs.set(color, (runs.get(color) || "") + `M${x} ${y}h${end-x}v1H${x}Z`);
      x = end;
    }
  }
  return Array.from(runs, ([c, d]) => `<path fill="#${c.toString(16).padStart(6, "0")}" d="${d}"/>`).join("");
}

let day: string;
export const GET: APIRoute = ({params, props}) => {
  const home = params.name === "home", night = params.name === "explore";
  const owl = paths(icons.owl).map(({fill, d}) => `<path fill="${fill}" d="${d}"/>`).join("");
  const title = (props.title as string).replaceAll("&", "&amp;").replaceAll("<", "&lt;");
  const size = Math.min(100, 1920 / title.length);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
    <rect width="1200" height="630" fill="${night ? "#181927" : "#fcfaf4"}"/>
    <g fill="${night ? "#f5ece1" : "#27231f"}" font-family="Newsreader 16pt" text-anchor="middle">
      <g transform="translate(564 65) scale(4)">${owl}</g>
      <text x="600" y="265" font-size="${size}">${title}</text>
      <text x="600" y="345" font-size="45">${home ? "Applied researcher at Chakra Labs" : "Sriraam Raja"}</text>
    </g>
    <g shape-rendering="crispEdges" transform="translate(0 390) scale(2)">${night ? lake(true) : day ??= lake(false)}</g>
  </svg>`;
  const png = new Resvg(svg, {font: {fontFiles: ["app/og/NewsreaderDisplay.ttf"], loadSystemFonts: false}}).render().asPng();
  return new Response(new Uint8Array(png), {headers: {"content-type": "image/png"}});
};
