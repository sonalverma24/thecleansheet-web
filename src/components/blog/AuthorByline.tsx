import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { authorInitials, type BlogAuthor } from "@/lib/blog-authors";

function AuthorAvatar({ author, size }: { author: BlogAuthor; size: number }) {
  const style = { width: size, height: size };
  if (author.photo) {
    return (
      <span
        className={`relative flex-shrink-0 rounded-full overflow-hidden border border-teal-100 ${author.isOrganization ? "bg-white" : "bg-teal-50"}`}
        style={style}
      >
        <Image
          src={author.photo}
          alt={author.name}
          fill
          sizes={`${size * 2}px`}
          className={author.isOrganization ? "object-contain p-0.5" : "object-cover object-top"}
        />
      </span>
    );
  }
  return (
    <span
      aria-hidden
      className="flex-shrink-0 rounded-full bg-teal-600 text-white flex items-center justify-center font-medium"
      style={{ ...style, fontSize: Math.round(size * 0.38) }}
    >
      {authorInitials(author.name)}
    </span>
  );
}

/** Compact byline for the meta bar under the subtitle. */
export function AuthorByline({ author, role }: { author: BlogAuthor; role?: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <AuthorAvatar author={author} size={32} />
      <div className="flex flex-col leading-snug">
        <span className="font-medium text-ink-700">{author.name}</span>
        <span className="text-xs text-ink-500">{role ?? author.role}</span>
      </div>
    </div>
  );
}

/** Short "about the author" note at the end of the article. */
export function AuthorCard({ author, role }: { author: BlogAuthor; role?: string }) {
  if (!author.credential) return null;
  return (
    <aside className="mt-14 pt-8 border-t border-teal-100 flex items-start gap-4">
      <AuthorAvatar author={author} size={44} />
      <div>
        <div className="text-xs uppercase tracking-widest text-ink-600 mb-1">
          {author.isOrganization ? "About this analysis" : "About the author"}
        </div>
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-medium text-ink-950">{author.name}</span>
          <span className="text-sm text-teal-700">{role ?? author.role}</span>
        </div>
        <p className="mt-1.5 text-sm text-ink-600 leading-relaxed max-w-2xl">{author.credential}</p>
        {author.profileUrl && (
          <a
            href={author.profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex items-center gap-1 text-sm text-teal-700 underline decoration-teal-300 underline-offset-2 hover:text-teal-800"
          >
            LinkedIn
            <ArrowUpRight size={13} />
          </a>
        )}
      </div>
    </aside>
  );
}
