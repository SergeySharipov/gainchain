import Image, { type StaticImageData } from "next/image";
import { cn } from "@/lib/utils";

/** A screenshot of the app, shown as a phone screen. */
export function PhoneShot({
  src,
  alt,
  priority,
  className,
}: {
  src: StaticImageData;
  alt: string;
  priority?: boolean;
  className?: string;
}) {
  return (
    <Image
      src={src}
      alt={alt}
      priority={priority}
      sizes="(min-width: 640px) 320px, 85vw"
      className={cn(
        "h-auto w-full max-w-[320px] rounded-[2rem] border-4 border-[#5c5c61] bg-background",
        className,
      )}
    />
  );
}
