"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { PAGE_SIZE, PREVIEW_PAGES } from "@/lib/little-labels-art";

/* A strip of real pages from the guide. Tap one to see it large. */
export default function PagePeek() {
  const [open, setOpen] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open !== null && !d.open) d.showModal();
    if (open === null && d.open) d.close();
  }, [open]);

  const shown = open === null ? null : PREVIEW_PAGES[open];
  return (
    <>
      <ul className="mt-6 -mx-4 px-4 sm:mx-0 sm:px-0 flex gap-4 overflow-x-auto snap-x snap-mandatory scroll-px-4 sm:scroll-px-0 pb-4 [scrollbar-width:thin]">
        {PREVIEW_PAGES.map((p, i) => (
          <li key={p.src} className="snap-start flex-shrink-0 w-[150px] sm:w-[170px]">
            <button type="button" onClick={() => setOpen(i)} className="group block w-full text-left" aria-label={`Open the page: ${p.caption}`}>
              <Image
                src={p.src}
                alt=""
                width={PAGE_SIZE.width}
                height={PAGE_SIZE.height}
                sizes="170px"
                className="w-full h-auto rounded-lg shadow-md shadow-black/10 ring-1 ring-black/5 transition-transform duration-300 group-hover:-translate-y-1 group-hover:rotate-[-1deg]"
              />
              <span className="mt-2.5 block text-[13.5px] leading-snug text-[#5f5c5c]">{p.caption}</span>
            </button>
          </li>
        ))}
      </ul>
      <dialog
        ref={dialog}
        onClose={() => setOpen(null)}
        onClick={(e) => e.target === e.currentTarget && setOpen(null)}
        className="m-auto p-0 bg-transparent backdrop:bg-black/70 max-h-[92vh] max-w-[min(92vw,460px)]"
      >
        {shown && (
          <div className="relative">
            <Image src={shown.src} alt={`Page from the guide: ${shown.caption}`} width={PAGE_SIZE.width} height={PAGE_SIZE.height} sizes="460px" className="w-auto h-auto max-h-[88vh] rounded-lg" />
            <p className="mt-2 text-center text-[14px] text-white">{shown.caption}</p>
            <button type="button" onClick={() => setOpen(null)} aria-label="Close" className="absolute top-2 right-2 w-9 h-9 rounded-full bg-black/60 text-white flex items-center justify-center">
              <X size={18} />
            </button>
          </div>
        )}
      </dialog>
    </>
  );
}
