import { shareImage } from "@/app/og/share-image";
export { size } from "@/app/og/share-image";

export const alt = "Writing by Sriraam Raja";
export const contentType = "image/png";

export default function Image() {
  return shareImage("Writing", "Sriraam Raja");
}
