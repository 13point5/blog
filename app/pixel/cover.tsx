import Image from "next/image";

export function Cover({
  src,
  src2,
  alt = "",
  live = false,
  priority = false,
}: {
  src: string;
  src2?: string;
  alt?: string;
  live?: boolean;
  priority?: boolean;
}) {
  return (
    <span className={`cover ${live ? "cover-live" : ""}`}>
      <Image src={src} alt={alt} width={240} height={135} unoptimized priority={priority} />
      {src2 && <Image src={src2} alt="" width={240} height={135} unoptimized />}
    </span>
  );
}
