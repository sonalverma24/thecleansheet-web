/* The Smart Shelf Score: questions, scoring and result text for shoppers. Pure, so the page, the email and
   the server all work from the same result. It scores how someone shops, never their skin or their products. */

export const SHELF_PATH = "/shelf-score";

export const SHELF_DISCLAIMER = "This scores your shopping habits. It is not skin or medical advice, and it says nothing about the products you own.";

export type ShelfAreaId = "label" | "claims" | "fit" | "spending";

export const SHELF_AREAS: { id: ShelfAreaId; name: string }[] = [
  { id: "label", name: "Reading the label" },
  { id: "claims", name: "Questioning claims" },
  { id: "fit", name: "Choosing for you" },
  { id: "spending", name: "Spending well" },
];

type Points = 1 | 2 | 4 | 5;
export interface ShelfQuestion {
  id: string;
  area: ShelfAreaId;
  text: string;
  options: { value: string; label: string; points: Points }[];
  /** The one thing to do differently, when this is their weakest answer. */
  habit: { title: string; how: string };
}

/** Options as [points, label]; the points are unique within a question, so they double as the stored value. */
const opts = (...list: [Points, string][]): ShelfQuestion["options"] => list.map(([points, label]) => ({ value: String(points), label, points }));

export const SHELF_SCORED: ShelfQuestion[] = [
  { id: "ingredients", area: "label", text: "Before you buy something new, how much of the ingredient list do you look at?",
    options: opts([1, "None of it"], [2, "I look for one name"], [4, "I skim it"], [5, "I read most of it"]),
    habit: { title: "Read the first five ingredients.", how: "Lists usually run from the most to the least, so the first five tell you what the product is mostly made of." } },
  { id: "position", area: "label", text: "When an ingredient is printed large on the front, do you check where it sits in the list?",
    options: opts([1, "Never"], [2, "Rarely"], [4, "Often"], [5, "Almost always"]),
    habit: { title: "Match the front of the pack to the back.", how: "Find the headline ingredient in the full list. Its place gives you a rough idea of how much is there, though some work in small amounts." } },
  { id: "dates", area: "label", text: "Do you know when the products you use now were opened, or when they expire?",
    options: opts([1, "No"], [2, "One or two of them"], [4, "Most of them"], [5, "All of them"]),
    habit: { title: "Write the opening date on the pack.", how: "Look for the small open-jar symbol. 12M means use it within 12 months of opening." } },
  // The best answer is not always last here, so the order gives nothing away.
  { id: "proven", area: "claims", text: "A pack says “clinically proven”. What do you usually do?",
    options: opts([2, "Like it, but don’t check"], [5, "Look for the test on this product"], [1, "Trust it"], [4, "Look for what was tested"]),
    habit: { title: "Ask what was tested.", how: "A test on one ingredient is not a test on the finished product. Look for which one the brand means." } },
  { id: "users", area: "claims", text: "“9 in 10 users saw a difference.” What would you want to know first?",
    options: opts([4, "How many people were asked"], [1, "Nothing, that’s convincing"], [5, "How many people, and how it was measured"], [2, "Whether my friends agree"]),
    habit: { title: "Look for the small print beside a percentage.", how: "Check how many people took part, and whether the result was measured or was their own opinion." } },
  { id: "free-from", area: "claims", text: "A product says it is “free from” something. What does that tell you?",
    options: opts([1, "It’s safer"], [5, "Only that it’s left out, so I check the rest"], [2, "It’s probably better"], [4, "Not much by itself"]),
    habit: { title: "Judge what is in it, not what is left out.", how: "“Free from” names one missing ingredient. It says nothing about the others, or about whether the missing one was a problem." } },
  { id: "suits", area: "fit", text: "How do you decide that a popular product suits you?",
    options: opts([1, "It’s popular"], [2, "Good reviews"], [4, "Reviews from skin like mine"], [5, "I check its ingredients against what my skin has reacted to"]),
    habit: { title: "Keep a short list of what your skin dislikes.", how: "Note any product that caused trouble and compare ingredient lists. Names that repeat are worth asking about." } },
  { id: "patch", area: "fit", text: "Do you patch test something new?",
    options: opts([1, "Never"], [2, "Only after I’ve had a reaction"], [4, "Usually"], [5, "Always"]),
    habit: { title: "Patch test before the first full use.", how: "Try a little on the inside of your arm for about a week. Stop if it itches, burns or turns red." } },
  { id: "unused", area: "spending", text: "How many products do you own that you’ve stopped using?",
    options: opts([1, "More than 6"], [2, "4 to 6"], [4, "2 or 3"], [5, "None or 1"]),
    habit: { title: "Finish one before you buy its replacement.", how: "Before you buy, look for something on your shelf that already does the same job." } },
  { id: "trigger", area: "spending", text: "What most often makes you buy?",
    options: opts([1, "A discount"], [2, "A creator or an ad"], [4, "A recommendation that I then check"], [5, "A need I’ve already worked out"]),
    habit: { title: "Name the need before you see the offer.", how: "Decide what you are missing first. A discount on something you don’t need is still money spent." } },
];

export const WHO = { id: "who", text: "Who are you shopping for?", options: [
  { value: "me", label: "Me" }, { value: "child", label: "My child" }, { value: "both", label: "Both of us" },
] };

export const SKIN = { id: "skin", text: "Which is closest to your skin?", options: [
  { value: "oily", label: "Oily" }, { value: "dry", label: "Dry" }, { value: "combination", label: "Combination" }, { value: "normal", label: "Normal" }, { value: "unsure", label: "I’m not sure" },
] };

export type ShelfAnswers = Record<string, string>;

/** The questions this person sees. Their own skin type is not asked when they shop only for a child. */
export function shelfQuestions(a: ShelfAnswers) {
  return [...SHELF_SCORED, WHO, ...(a.who === "child" ? [] : [SKIN])];
}

/** The answers when every question they were asked has one of its own options; otherwise null. */
export function parseShelfAnswers(input: unknown): ShelfAnswers | null {
  if (!input || typeof input !== "object") return null;
  const given = input as Record<string, unknown>;
  const out: ShelfAnswers = {};
  for (const q of [...SHELF_SCORED, WHO, SKIN]) {
    if (q.id === SKIN.id && out.who === "child") continue;
    const value = Object.hasOwn(given, q.id) ? given[q.id] : undefined;
    if (!q.options.some((o) => o.value === value)) return null;
    out[q.id] = value as string;
  }
  return out;
}

export type ShelfTierId = "trusting" | "curious" | "proof-first";
export interface ShelfLink { label: string; href: string; note: string }

export const SHELF_TIERS: Record<ShelfTierId, { name: string; from: number; opening: string; action: ShelfLink }> = {
  trusting: { name: "Trusting Shopper", from: 0, opening: "Right now, packaging is doing much of the deciding. One habit changes that.",
    action: { label: "Learn to read a label", href: "/education#read-the-label", note: "It takes about a minute, with an example pack to practise on." } },
  curious: { name: "Curious Shopper", from: 45, opening: "You ask good questions. Next, ask them before you pay.",
    action: { label: "Check a product you own", href: "/products", note: "See its claims next to the evidence behind them. You’ll need a free account to open an analysis." } },
  "proof-first": { name: "Proof-First Shopper", from: 75, opening: "You look for proof before you buy. Put that to work on your next choice.",
    action: { label: "Compare two products", href: "/products#registry", note: "Pick two of the same type from our list, then press Compare." } },
};

export function shelfTierFor(overall: number): ShelfTierId {
  if (overall >= SHELF_TIERS["proof-first"].from) return "proof-first";
  return overall >= SHELF_TIERS.curious.from ? "curious" : "trusting";
}

const GUIDES: Record<string, ShelfLink> = Object.fromEntries(["oily", "dry", "combination", "normal"].map((t) => [t, {
  label: `Your ${t} skin guide`, href: `/learn/guides/${t}-skin`, note: "Free to read online. Downloading it needs a free account.",
}]));
const ALL_GUIDES: ShelfLink = { label: "Guides for every skin type", href: "/learn#skin-type-guides", note: "Not sure of your type? Start here. The guides are free." };
const LITTLE_LABELS: ShelfLink = { label: "Little Labels: how conscious parents buy baby care", href: "/learn/guides/little-labels", note: "Our paid guide for parents, ₹199." };

export interface ShelfResult {
  overall: number;
  tier: ShelfTierId;
  areas: { id: ShelfAreaId; name: string; score: number }[];
  /** Their best area, unless all four are level. */
  strongest: string | null;
  /** The one habit to change, or null when every answer was the best one. */
  habit: ShelfQuestion["habit"] | null;
  extras: ShelfLink[];
}

export function scoreShelf(a: ShelfAnswers): ShelfResult {
  const points = (q: ShelfQuestion) => q.options.find((o) => o.value === a[q.id])?.points ?? 1;
  const inArea = (id: ShelfAreaId) => SHELF_SCORED.filter((q) => q.area === id);

  const exact = SHELF_AREAS.map(({ id, name }) => {
    const qs = inArea(id);
    return { id, name, score: (qs.reduce((sum, q) => sum + points(q) - 1, 0) / (qs.length * 4)) * 100 };
  });
  const overall = Math.round(exact.reduce((sum, x) => sum + x.score, 0) / exact.length);

  // Sorts are stable, so a tie goes to the earlier area or question.
  const byScore = [...exact].sort((x, y) => x.score - y.score);
  const lowest = byScore[0];
  const highest = exact.find((x) => x.score === byScore[byScore.length - 1].score)!;
  const weakest = [...inArea(lowest.id)].sort((x, y) => points(x) - points(y))[0];

  return {
    overall,
    tier: shelfTierFor(overall),
    areas: exact.map((x) => ({ ...x, score: Math.round(x.score) })),
    strongest: highest.score > lowest.score ? highest.name : null,
    habit: lowest.score < 100 ? weakest.habit : null,
    extras: [
      ...(a.who === "child" ? [] : [GUIDES[a.skin] ?? ALL_GUIDES]),
      ...(a.who === "me" ? [] : [LITTLE_LABELS]),
    ],
  };
}
