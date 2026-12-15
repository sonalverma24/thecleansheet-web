// Who writes for Reads, and why a reader should trust them.
// Every post's `author` must match a key here: `blog-authors.test.ts` fails otherwise.
// Only state credentials the person has confirmed; leave `photo` out to show initials.

export type BlogAuthor = {
  name: string;
  /** Short tag shown under the name in the byline. */
  role: string;
  /** One or two sentences on why this person is qualified to write the piece. */
  credential: string;
  /** Small square-ish photo; falls back to initials (people) or the logo (desk bylines). */
  photo?: string;
  /** A desk byline rather than a named person: rendered with the logo and as an Organization in schema. */
  isOrganization?: boolean;
  profileUrl?: string;
};

export const BLOG_AUTHORS: Record<string, BlogAuthor> = {
  "Sonal Verma": {
    name: "Sonal Verma",
    role: "Building trust infrastructure to decode marketing claims @ The Clean Sheet",
    credential:
      "Sonal founded The Clean Sheet to close the gap between what beauty products claim and what they can show. She leads its ingredient analysis and certification standard.",
    photo: "/images/founder-sonal.png",
    profileUrl: "https://www.linkedin.com/in/sonalverma24/",
  },
  "Rhea Sugwekar": {
    name: "Rhea Sugwekar",
    role: "Cosmetic Regulatory & Research Specialist",
    credential:
      "Rhea researches cosmetic regulation and ingredient evidence for The Clean Sheet.",
    photo: "/images/authors/rhea-sugwekar.jpg",
  },
  "The Clean Sheet Team": {
    name: "The Clean Sheet Team",
    role: "Research team",
    credential:
      "Researched and checked by The Clean Sheet team against published regulations, peer-reviewed studies and the named sources listed in the article.",
    photo: "/logo.png",
    isOrganization: true,
  },
  "The Clean Sheet Research Desk": {
    name: "The Clean Sheet Research Desk",
    role: "Regulatory research",
    credential:
      "The Research Desk tracks cosmetic regulation in India and abroad, and cites the primary legal texts behind every summary.",
    photo: "/logo.png",
    isOrganization: true,
  },
};

export function getAuthor(name: string): BlogAuthor {
  return (
    BLOG_AUTHORS[name] ?? {
      name,
      role: "Contributor",
      credential: "",
    }
  );
}

export function authorInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}
