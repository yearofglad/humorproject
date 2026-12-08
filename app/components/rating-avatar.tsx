"use client";
import Image from "next/image";
import { useState } from "react";

export function RatingAvatar({ src }: { src?: string }) {
  const [failedSrc, setFailedSrc] = useState<string>();
  const photo = src && failedSrc !== src ? src : undefined;
  return <Image className={`rating-avatar${photo ? "" : " rating-avatar-fallback"}`}
    src={photo || "/design/person.png"} alt="" width={32} height={32} unoptimized
    onError={photo ? () => setFailedSrc(photo) : undefined} />;
}
