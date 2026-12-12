import { shareImage } from "./og/share-image";
export { size } from "./og/share-image";

export const alt = "Sriraam Raja, applied researcher at Chakra Labs";
export const contentType = "image/png";

export default function Image() {
  return shareImage("Hi, I’m Sriraam.", "Applied researcher at Chakra Labs");
}
