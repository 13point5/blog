import { cardSize, socialCard } from "@/app/components/social-card";

export const alt = "Sriraam — Applied Researcher at Chakra Labs";
export const size = cardSize;
export const contentType = "image/png";

export default function Image() {
  return socialCard({ page: "home" });
}
