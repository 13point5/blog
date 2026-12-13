import { icons, paths, sizeOf } from "../pixel/icons";
const [width, height] = sizeOf(icons.owl);
export function GET() {
  const lines = paths(icons.owl).map(({ fill, d }) => `<path fill="${fill}" d="${d}"/>`).join("");
  return new Response(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges">${lines}</svg>`,
    {headers: {"content-type": "image/svg+xml"}});
}
