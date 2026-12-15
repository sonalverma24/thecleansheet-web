import Image from "next/image";
import type { CSSProperties } from "react";

export type StackPage = { src: string; width: number; height: number };
export type StackSticker = { src: string; w: number; tilt: number; pos: CSSProperties; delay: number };

/* A guide's front page on top of two others, fanned like a book, with optional stickers floating round it. */
export default function CoverStack({
  back,
  front,
  alt,
  stickers = [],
  width,
  sizes,
  priority = false,
}: {
  back: [StackPage, StackPage];
  front: StackPage;
  alt: string;
  stickers?: StackSticker[];
  width: string;
  sizes: string;
  priority?: boolean;
}) {
  const page = (p: StackPage, cls: string, a = "") => (
    <Image
      src={p.src}
      alt={a}
      width={p.width}
      height={p.height}
      sizes={sizes}
      priority={priority}
      className={`absolute inset-0 w-full h-auto rounded-md sm:rounded-lg shadow-lg shadow-black/10 ring-1 ring-black/5 ${cls}`}
    />
  );
  return (
    <div className={`relative ${width} mx-auto`} style={{ aspectRatio: `${front.width} / ${front.height}` }}>
      {page(back[0], "-rotate-[9deg] -translate-x-[18%] translate-y-[3%]")}
      {page(back[1], "rotate-[8deg] translate-x-[18%] translate-y-[2%]")}
      {page(front, "", alt)}
      {stickers.map((s) => (
        <Image
          key={s.src}
          src={s.src}
          alt=""
          aria-hidden
          width={s.w}
          height={s.w}
          className="absolute h-auto drop-shadow-md motion-safe:animate-[sticker-bob_5s_ease-in-out_infinite] pointer-events-none select-none"
          style={{ ...s.pos, width: s.w, ["--tilt" as string]: `${s.tilt}deg`, transform: `rotate(${s.tilt}deg)`, animationDelay: `${s.delay}s` }}
        />
      ))}
    </div>
  );
}
