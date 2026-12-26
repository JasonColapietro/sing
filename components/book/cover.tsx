import Image from "next/image";

/**
 * The finished first page of each PDF. The title also appears as a heading
 * beside the cover. Reserve space before loading the image so the shelf and
 * the chapter links below it stay put.
 *
 * `sizes` is the width the cover is drawn at. With it the image optimizer
 * sends a file that size (the source is about 130KB); without it the source
 * is sent as it is, which suits the full-size shelf covers.
 */
export function BookCover({ slug, className = "", sizes }: { slug: string; className?: string; sizes?: string }) {
  const isBook = slug === "the-measured-voice" || slug === "the-voice-atlas";
  return (
    <span
      aria-hidden="true"
      className={`relative block shrink-0 overflow-hidden rounded-l-[2px] rounded-r-[5px] bg-panel2 shadow-[0_2px_3px_#24170736,0_11px_17px_-7px_#24170759] ${className}`}
    >
      <Image
        src={`/covers/${slug}.webp`}
        unoptimized={!sizes}
        sizes={sizes}
        width={isBook ? 420 : 612}
        height={isBook ? 596 : 792}
        alt=""
        className="block h-auto w-full"
      />
      <span className="absolute inset-0 bg-[linear-gradient(90deg,#0005,transparent_1.5%,#fff2_2.5%,#0003_3.5%,transparent_5%,transparent_98%,#0002)]" />
    </span>
  );
}
