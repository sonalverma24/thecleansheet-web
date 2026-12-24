"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";

/* Reads a PDF on the page. Phones do not show PDFs inside a web page (iPhone shows only the first
   page, Android none), so the pages are drawn here with pdf.js, and only those near the screen. */

type PageLink = { box: number[]; page?: number; url?: string };

async function pageLinks(doc: PDFDocumentProxy, n: number): Promise<PageLink[]> {
  const page = await doc.getPage(n);
  const [x0, y0, x1, y1] = page.view;
  const out: PageLink[] = [];
  for (const a of await page.getAnnotations()) {
    if (a.subtype !== "Link") continue;
    const [l, b, r, t] = a.rect as number[];
    const box = [(l - x0) / (x1 - x0), (y1 - t) / (y1 - y0), (r - l) / (x1 - x0), (t - b) / (y1 - y0)].map((v) => v * 100);
    if (a.url) out.push({ box, url: a.url });
    else if (a.dest) {
      const dest = typeof a.dest === "string" ? await doc.getDestination(a.dest) : a.dest;
      const ref = dest?.[0];
      if (ref == null) continue;
      out.push({ box, page: typeof ref === "number" ? ref + 1 : (await doc.getPageIndex(ref)) + 1 });
    }
  }
  return out;
}

function goTo(n: number) {
  document.getElementById(`page-${n}`)?.scrollIntoView({ block: "start" });
}

function ReaderPage({ doc, n, ratio, onSeen }: { doc: PDFDocumentProxy; n: number; ratio: number; onSeen: (n: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(false);
  const [links, setLinks] = useState<PageLink[]>([]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    // A fast scroll can queue several changes at once: the last one is where the page is now.
    const load = new IntersectionObserver((es) => setNear(es[es.length - 1].isIntersecting), { rootMargin: "1200px 0px" });
    const seen = new IntersectionObserver((es) => es[es.length - 1].isIntersecting && onSeen(n), { rootMargin: "-45% 0px -50% 0px" });
    load.observe(el);
    seen.observe(el);
    return () => {
      load.disconnect();
      seen.disconnect();
    };
  }, [n, onSeen]);

  useEffect(() => {
    const c = canvas.current;
    const width = box.current?.clientWidth;
    if (!near || !c || !width) return;
    let task: RenderTask | undefined;
    let stopped = false;
    void (async () => {
      try {
        const page = await doc.getPage(n);
        if (stopped) return;
        const scale = (width * Math.min(window.devicePixelRatio || 1, 2)) / page.getViewport({ scale: 1 }).width;
        const viewport = page.getViewport({ scale });
        c.width = Math.floor(viewport.width);
        c.height = Math.floor(viewport.height);
        task = page.render({ canvas: c, viewport });
        await task.promise;
        const found = await pageLinks(doc, n);
        if (!stopped) setLinks(found);
      } catch (e) {
        if (!stopped) console.error("[reader] page", n, e);
      }
    })();
    return () => {
      stopped = true;
      task?.cancel();
      // Free the memory of pages far from the screen.
      c.width = 0;
      c.height = 0;
    };
  }, [near, doc, n]);

  return (
    <div ref={box} id={`page-${n}`} className="relative w-full bg-white shadow-sm scroll-mt-[136px]" style={{ aspectRatio: ratio }}>
      <canvas ref={canvas} role="img" aria-label={`Page ${n}`} className="absolute inset-0 w-full h-full" />
      {near && links.map((l, i) => {
        const style = { left: `${l.box[0]}%`, top: `${l.box[1]}%`, width: `${l.box[2]}%`, height: `${l.box[3]}%` };
        return l.url ? (
          <a key={i} href={l.url} target="_blank" rel="noopener noreferrer" aria-label="Open link" className="absolute" style={style} />
        ) : (
          <button key={i} type="button" onClick={() => goTo(l.page!)} aria-label={`Go to page ${l.page}`} className="absolute cursor-pointer" style={style} />
        );
      })}
    </div>
  );
}

export default function PdfReader({ src, downloadHref, backHref, title }: { src: string; downloadHref: string; backHref: string; title: string }) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [ratio, setRatio] = useState(0.56);
  const [current, setCurrent] = useState(1);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let stopped = false;
    let close: (() => void) | undefined;
    void (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
        if (stopped) return;
        const task = pdfjs.getDocument({ url: src });
        close = () => void task.destroy();
        const loaded = await task.promise;
        const { width, height } = (await loaded.getPage(1)).getViewport({ scale: 1 });
        if (stopped) return;
        setRatio(width / height);
        setDoc(loaded);
      } catch (e) {
        if (stopped) return;
        console.error("[reader]", e);
        setFailed(true);
      }
    })();
    return () => {
      stopped = true;
      close?.();
    };
  }, [src]);

  return (
    <div className="bg-[#F2F1EE] min-h-screen">
      <div className="sticky top-[var(--bar-h)] lg:top-16 z-30 bg-white/95 backdrop-blur border-b border-[rgba(40,40,40,0.1)]">
        <div className="max-w-[720px] mx-auto px-4 h-14 flex items-center justify-between gap-4 text-[14px]">
          <Link href={backHref} className="text-[#248179] hover:underline truncate">← {title}</Link>
          {doc && (
            <label className="flex items-center gap-2 text-[#767373] whitespace-nowrap">
              <span className="sr-only">Go to page</span>
              <select value={current} onChange={(e) => goTo(Number(e.target.value))} className="border border-[rgba(40,40,40,0.15)] rounded-lg px-2 py-1 bg-white text-[#262525] tabular-nums">
                {Array.from({ length: doc.numPages }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
              </select>
              of {doc.numPages}
            </label>
          )}
          <a href={downloadHref} className="text-[#248179] hover:underline">Download</a>
        </div>
      </div>
      <div className="max-w-[560px] mx-auto px-3 py-6 flex flex-col gap-4">
        {failed ? (
          <p role="alert" className="py-20 text-center text-[15px] text-[#262525]">We couldn’t open the guide here. Please refresh, or use Download above.</p>
        ) : !doc ? (
          <p role="status" className="py-20 text-center text-[15px] text-[#767373]">Opening your guide…</p>
        ) : (
          Array.from({ length: doc.numPages }, (_, i) => <ReaderPage key={i} doc={doc} n={i + 1} ratio={ratio} onSeen={setCurrent} />)
        )}
      </div>
    </div>
  );
}
