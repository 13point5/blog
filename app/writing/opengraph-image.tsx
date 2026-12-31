import { cardSize, socialCard } from "@/app/components/social-card";

export const alt = "Writing by Sriraam";
export const size = cardSize;
export const contentType = "image/png";

export default function Image() {
  return socialCard({ page: "writing" });
}
