export type Routine = { step: number; action: string; detail: string };
export type IngredientTip = { category: string; items: string[] };
export type CauseItem = { label: string; items: string[] };

export type SkinGuide = {
  slug: string;
  title: string;
  skinType: string;
  tagline: string;
  silverLining: string;
  accentFrom: string;
  accentTo: string;
  causes: CauseItem[];
  habits: string[];
  mistakes: string[];
  ingredientSections: { heading: string; tips: string[] }[];
  morningRoutine: Routine[];
  nightRoutine: Routine[];
  checklist: string[];
};

export const SKIN_GUIDES: SkinGuide[] = [
  {
    slug: "oily-skin",
    title: "Oily Skin Care Guide",
    skinType: "Oily Skin",
    tagline: "Manage excess sebum, control shine, and build a minimal routine that keeps your skin balanced.",
    silverLining: "Dermatologists note that oily skin tends to be thicker, with fewer wrinkles. The aim is balance: gentle care, not stripping.",
    accentFrom: "from-teal-600",
    accentTo: "to-teal-800",
    causes: [
      { label: "From inside", items: [
          "Genetics: oily skin runs in families",
          "Hormones: oil rises at puberty and around periods",
          "Stress",
          "Diet may play a part for some people (see the myths)",
        ] },
      { label: "From outside", items: [
          "Heat and humidity in summer and monsoon",
          "Harsh cleansers that irritate skin",
          "Heavy creams and oils on the face",
          "Touching your face and an oily scalp",
        ] },
    ],
    habits: [
      "Wash twice a day, and after sweating: Use your fingertips and a gentle foaming wash. No scrubbing, even to remove makeup.",
      "Moisturise anyway: A light, oil-free gel keeps skin calm so it has less reason to overproduce.",
      "Blot, don't wash, at midday: Press a blotting paper on the skin for a few seconds. Rubbing spreads the oil.",
      "Keep hair and hands off your face: Wash an oily scalp regularly; hands carry oil and bacteria to pores.",
      "Change pillowcases often: Every 2 to 3 days, and use a separate soft towel for your face.",
      "Use clay masks before events: Bentonite or multani mitti absorb oil for a few hours. Once a week is plenty.",
    ],
    mistakes: [
      "Harsh or alcohol toners: The tight, matte feeling is irritation. Skip oil-based and alcohol-based cleansers and toners.",
      "Scrubs: Gritty particles irritate and can spread acne. Use salicylic acid instead.",
      "Heavy oils on the face: Coconut oil and cocoa butter suit the body, not oily facial skin.",
      "Too many layers: Essences, multiple serums and creams can clog pores. Three steps morning and night is enough.",
      "Popping and picking: Raises the risk of marks and scars. Treat the spot and leave it.",
    ],
    ingredientSections: [
      { heading: "What to look for", tips: [
          "Salicylic acid (0.5 to 2%): Oil-soluble; clears inside pores. Ideal in a wash or leave-on. Use: 0.5\u20132% wash or leave-on \u00b7 start 3 nights a week.",
          "Niacinamide (2 to 5%): A 2% niacinamide moisturiser reduced sebum in a 4-week trial. Use: 2\u20135% serum \u00b7 morning or night.",
          "Zinc PCA: Helps control oil. Use: Serum or gel \u00b7 daily.",
          "Glycerin, hyaluronic acid: Hydrate without heaviness. Use: Gel moisturiser \u00b7 twice daily.",
          "\"Oil-free\" and \"non-comedogenic\": Unregulated terms, but a useful starting filter. Use: Check every leave-on product.",
          "Benzoyl peroxide (2.5%): For active acne; can bleach fabrics. Use: 2.5% wash or spot gel \u00b7 once daily, bleaches fabric.",
          "Sunscreen: Broad spectrum, SPF 30+ and PA+++ or higher. Two finger lengths for face and neck, every morning.",
        ] },
      { heading: "Use with care", tips: [
          "Glycolic acid: Helps oil and texture but can irritate. Use less often if skin stings.",
          "Retinoids such as adapalene: Very effective for acne; in India use on a doctor's advice",
          "Clay masks: Overuse dries skin out and triggers rebound shine",
        ] },
      { heading: "What to skip", tips: [
          "Alcohol Denat. toners: Irritate and dehydrate",
          "Heavy oils and butters on the face: Can clog pores",
          "Physical scrubs: Irritate active acne",
          "Parfum: An avoidable irritant for acne-prone skin",
          "Label tip: For oily skin, a light texture matters as much as the ingredients. Look for water, glycerin and niacinamide near the top, and be wary of heavy oils or butters in the first five ingredients of a face cream.",
        ] },
    ],
    morningRoutine: [
      { step: 1, action: "Cleanse", detail: "A gentle foaming face wash" },
      { step: 2, action: "Treat", detail: "Optional niacinamide serum" },
      { step: 3, action: "Protect", detail: "An oil-free, non-comedogenic gel sunscreen, SPF 30+" },
    ],
    nightRoutine: [
      { step: 1, action: "Cleanse", detail: "The same gentle wash, to remove sunscreen and sweat" },
      { step: 2, action: "Treat", detail: "Salicylic acid a few nights a week, or your doctor's treatment" },
      { step: 3, action: "Moisturise", detail: "A light, oil-free gel moisturiser" },
    ],
    checklist: [
      "Wash up to twice a day and after sweating, with a gentle foaming wash.",
      "Moisturise daily with a light, oil-free gel.",
      "Wear oil-free, non-comedogenic sunscreen every morning, even with acne.",
      "Give any change 6 to 12 weeks before judging it.",
    ],
  },
  {
    slug: "dry-skin",
    title: "Dry Skin Care Guide",
    skinType: "Dry Skin",
    tagline: "Restore your moisture barrier, lock in hydration, and avoid the habits that strip your skin dry.",
    silverLining: "Dry skin is less prone to visible pores and breakouts, and it responds quickly once the barrier is repaired.",
    accentFrom: "from-teal-400",
    accentTo: "to-teal-600",
    causes: [
      { label: "From inside", items: [
          "Genetics: some people simply make less oil",
          "Eczema-prone or very dry skin conditions run in families",
          "Age: oil production falls over the years",
          "A barrier weakened by over-cleansing or strong actives",
        ] },
      { label: "From outside", items: [
          "Winter air with low humidity, especially in North India",
          "Air conditioning and heaters",
          "Long, hot showers",
          "Foaming cleansers, alcohol and fragrance",
          "Rough towels and wool against the skin",
        ] },
    ],
    habits: [
      "Moisturise on damp skin: Apply within a few minutes of washing, while skin is still slightly damp, to seal water in.",
      "Keep baths short and warm: Five to 10 minutes in warm, not hot, water. Close the bathroom door to keep humidity in.",
      "Pat, never rub: Press a soft towel against the skin. Rubbing breaks the barrier you are trying to repair.",
      "Skip the morning cleanser: If your skin is very dry, plain water in the morning is enough. Cleanse properly at night.",
      "Run a humidifier: A small one in the bedroom helps in winter. Clean it regularly to prevent mould.",
      "Choose cotton: Wear cotton or silk against the skin; keep wool and polyester on an outer layer.",
    ],
    mistakes: [
      "Hot water: It strips oils fastest. Use lukewarm water on the face and body.",
      "Foaming or soap-based cleansers: A rich lather often means a harsher cleanser. Choose creamy, non-foaming formulas.",
      "Too many actives: A damaged barrier reacts to everything. Fix comfort first, then add one active at a time.",
      "Strong exfoliation: Scrubs and high-strength acids worsen dryness. If flakes bother you, a gentle lactic acid once or twice a week is enough.",
      "Fragrance and alcohol: Both irritate dry skin. \"Unscented\" can still contain masking fragrance; look for \"fragrance-free\".",
    ],
    ingredientSections: [
      { heading: "What to look for", tips: [
          "Ceramides (Ceramide NP, AP, EOP): Rebuild the barrier's natural fats. Use: Cream \u00b7 morning and night.",
          "Glycerin: Draws water into the skin; inexpensive and reliable. Use: Any moisturiser \u00b7 twice daily.",
          "Hyaluronic acid (Sodium Hyaluronate): Holds water; apply on damp skin and seal with cream. Use: Serum on damp skin \u00b7 seal with cream.",
          "Petrolatum: The strongest sealant; ideal for very dry patches and lips. Use: Thin layer \u00b7 night, dry patches, lips.",
          "Dimethicone: A light silicone that seals and smooths. Use: In creams \u00b7 daily.",
          "Shea butter, squalane: Soften and replenish oils. Use: Cream or a few drops \u00b7 night.",
          "Panthenol: Hydrates and soothes. Use: Serum or cream \u00b7 daily.",
          "Urea or lactic acid (body): Hydrate and smooth rough elbows, knees and heels. Use: Body lotion \u00b7 daily on rough areas.",
          "Sunscreen: Broad spectrum, SPF 30+ and PA+++ or higher. Two finger lengths for face and neck, every morning.",
        ] },
      { heading: "Use with care", tips: [
          "Retinol and retinoids: Effective, but drying. Start slowly and use the moisturiser sandwich.",
          "Glycolic acid: Can sting dry skin; prefer gentle lactic or mandelic acid.",
          "Vitamin C (L-ascorbic acid): Strong forms can sting; try a gentler derivative.",
        ] },
      { heading: "What to skip", tips: [
          "Alcohol Denat. high on the list: Dries and irritates",
          "Parfum and essential oils: Common irritants for a weak barrier",
          "Sodium Lauryl Sulfate: A harsh cleanser",
          "Gritty scrubs: Create micro-tears in fragile skin",
          "Label tip: For a cream, look for a humectant (glycerin, hyaluronic acid) and a sealant (petrolatum, dimethicone, shea) both in the first half of the list. If water and alcohol lead the list, it will feel light but will not last.",
        ] },
    ],
    morningRoutine: [
      { step: 1, action: "Rinse", detail: "Plain lukewarm water, or a creamy cleanser if needed" },
      { step: 2, action: "Moisturise", detail: "A cream with ceramides or glycerin, on damp skin" },
      { step: 3, action: "Protect", detail: "A creamy SPF 30+ sunscreen" },
    ],
    nightRoutine: [
      { step: 1, action: "Cleanse", detail: "Gentle, non-foaming cleanser or cleansing balm" },
      { step: 2, action: "Treat", detail: "Optional hydrating serum on damp skin" },
      { step: 3, action: "Seal", detail: "A rich cream; petrolatum on very dry patches" },
    ],
    checklist: [
      "Apply moisturiser within a few minutes of washing, on damp skin.",
      "Keep baths and showers to 5 to 10 minutes in warm water.",
      "Wear a creamy SPF 30+ sunscreen every morning.",
      "Patch test new products on the inner arm for 7 to 10 days.",
    ],
  },
  {
    slug: "combination-skin",
    title: "Combination Skin Care Guide",
    skinType: "Combination Skin",
    tagline: "Balance an oily T-zone and dry cheeks without compromising either area.",
    silverLining: "Combination skin gives you flexibility, you can use targeted treatments for different zones, which often leads to a more refined and balanced complexion over time.",
    accentFrom: "from-teal-500",
    accentTo: "to-teal-800",
    causes: [
      { label: "From inside", items: [
          "Genetics: the distribution of oil glands",
          "Hormones, which mainly increase T-zone oil",
          "Stress",
        ] },
      { label: "From outside", items: [
          "Seasons: oilier in summer and monsoon, drier in winter",
          "Products made for one skin type used on the whole face",
          "Harsh washes that dry the cheeks",
          "An oily scalp and fringe touching the forehead",
        ] },
    ],
    habits: [
      "Zone your cleanser: Start on the T-zone, leave it for about 30 seconds, then spread the remainder over the cheeks and rinse.",
      "Multi-mask: Clay on the T-zone, a hydrating mask on the cheeks, at the same time.",
      "Cheeks first: Apply moisturiser to cheeks first, then use what is left on your fingers for the T-zone.",
      "Spot-treat only: Acne treatments go on spots, not on dry cheeks.",
      "Wash your scalp: Oil and dandruff from the scalp and fringe can trigger forehead breakouts.",
      "Change pillowcases often: Every 2 to 3 days, with a separate soft face towel.",
    ],
    mistakes: [
      "Over-washing: More than twice a day dries the cheeks and can make the T-zone oilier.",
      "Alcohol toners: A matte look for an hour, irritation for days.",
      "Scrubs: Irritate dry cheeks and inflamed T-zone pores alike.",
      "One heavy cream everywhere: Use richer textures only where skin is dry.",
      "Too many products: Keep it to three steps each side of the day.",
    ],
    ingredientSections: [
      { heading: "What to look for", tips: [
          "Niacinamide (2 to 5%): Balances oil and supports the barrier: safe for both zones. Use: 2\u20135% \u00b7 whole face, daily.",
          "Salicylic acid: On the T-zone, for blackheads. Use: T-zone only \u00b7 2\u20133 nights a week.",
          "Mandelic or lactic acid: Gentler acids that suit both zones. Use: Low strength \u00b7 1\u20132 nights a week.",
          "Ceramides, glycerin: For the cheeks. Use: Cream on cheeks \u00b7 night.",
          "Zinc PCA: For T-zone oil. Use: T-zone \u00b7 daily.",
          "Gel or lotion textures: Light enough for the T-zone, layer more on cheeks. Use: Base moisturiser \u00b7 twice daily.",
          "Sunscreen: Broad spectrum, SPF 30+ and PA+++ or higher. Two finger lengths for face and neck, every morning.",
        ] },
      { heading: "Use with care", tips: [
          "Glycolic acid: Can irritate the cheeks",
          "Rich creams with butters: Fine on cheeks, can clog the T-zone",
          "Retinoids: Start slowly; dry cheeks feel them first",
        ] },
      { heading: "What to skip", tips: [
          "Alcohol Denat. toners: Dehydrate the cheeks",
          "Physical scrubs: Irritate both zones",
          "Parfum: An avoidable irritant",
          "Label tip: Choose one moisturiser light enough for your T-zone. On the cheeks, layer a little more of the same product, or add a ceramide cream at night only.",
        ] },
    ],
    morningRoutine: [
      { step: 1, action: "Cleanse", detail: "A gentle wash, focused on the T-zone" },
      { step: 2, action: "Moisturise", detail: "A light gel, a little extra on cheeks" },
      { step: 3, action: "Protect", detail: "An oil-free SPF 30+ sunscreen" },
    ],
    nightRoutine: [
      { step: 1, action: "Cleanse", detail: "Gentle wash to remove sunscreen and pollution" },
      { step: 2, action: "Treat", detail: "Niacinamide all over, or salicylic acid on the T-zone" },
      { step: 3, action: "Moisturise", detail: "Cream on cheeks first, leftover on the T-zone" },
    ],
    checklist: [
      "Use one gentle routine; adjust the amount for each zone.",
      "Put salicylic acid on the T-zone only.",
      "Wear oil-free sunscreen every morning.",
      "Retest your skin type each season.",
    ],
  },
  {
    slug: "normal-skin",
    title: "Normal Skin Care Guide",
    skinType: "Normal Skin",
    tagline: "Maintain your skin's natural balance and protect it from premature ageing with a simple, consistent routine.",
    silverLining: "Normal skin is the most forgiving skin type, it responds well to a wide range of products and can achieve excellent long-term results with minimal effort.",
    accentFrom: "from-teal-300",
    accentTo: "to-teal-600",
    causes: [
      { label: "From inside", items: [
          "Genetics",
          "Age: normal skin often drifts drier over the years",
          "Hormones, which can bring occasional breakouts",
        ] },
      { label: "From outside", items: [
          "Sun exposure: the largest driver of visible ageing you can control",
          "Pollution in Indian cities",
          "Over-exfoliating and too many actives",
          "Hot water",
        ] },
    ],
    habits: [
      "Fix the three pillars first: Cleanser, moisturiser, sunscreen. Add serums only once these are steady.",
      "Use room-temperature water: Warm or hot water strips oils even from normal skin.",
      "A coin-sized amount of cleanser: More lather does not mean cleaner skin.",
      "Reapply sunscreen when outdoors: Every 2 hours outside, and after sweating.",
      "Sleep and diet: Seven to eight hours of sleep and a balanced diet show on the skin.",
      "Patience: Give any change 6 to 12 weeks before judging it.",
    ],
    mistakes: [
      "Starting with serums: A serum cannot compensate for skipped sunscreen or a harsh cleanser.",
      "Chasing trends: Every new product risks upsetting skin that was fine.",
      "Over-exfoliation: Daily acids or scrubs wear down a healthy barrier.",
      "Harsh home remedies: Lemon, baking soda and gritty sugar scrubs irritate.",
      "Giving up early: Switching products every two weeks means nothing gets a fair trial.",
    ],
    ingredientSections: [
      { heading: "What to look for", tips: [
          "A gentle cleanser: Non-stripping; creamy or low-foam. Use: Coin-sized \u00b7 once or twice daily.",
          "Ceramides, glycerin: Maintain the barrier. Use: Moisturiser \u00b7 twice daily.",
          "Broad-spectrum sunscreen: SPF 30+, PA+++ or higher. Use: Two finger lengths \u00b7 every morning.",
          "Vitamin C (morning, optional): Antioxidant support under sunscreen. Use: Serum \u00b7 morning, under sunscreen.",
          "Niacinamide (optional): Tone, texture and barrier support. Use: 2\u20135% \u00b7 morning or night.",
          "Retinol (night, from your 30s, optional): Supports cell turnover and fine lines. Use: Pea-sized \u00b7 start 2 nights a week \u00b7 avoid in pregnancy.",
          "Sunscreen: Broad spectrum, SPF 30+ and PA+++ or higher. Two finger lengths for face and neck, every morning.",
        ] },
      { heading: "Use with care", tips: [
          "Retinol: Start slowly; avoid in pregnancy",
          "Strong acids: Once or twice a week at most",
          "Multiple actives together: Introduce one at a time",
        ] },
      { heading: "What to skip", tips: [
          "Gritty scrubs: Unnecessary abrasion",
          "Alcohol-heavy toners: Dry out balanced skin",
          "Parfum in leave-on products: An avoidable irritant",
          "Label tip: With normal skin, the label to read most closely is your sunscreen's. Check for broad spectrum, SPF 30 or higher and PA+++, and choose a texture you will enjoy using every day.",
        ] },
    ],
    morningRoutine: [
      { step: 1, action: "Cleanse", detail: "Gentle wash, or plain water if skin feels balanced" },
      { step: 2, action: "Moisturise", detail: "A light lotion or cream" },
      { step: 3, action: "Protect", detail: "Broad-spectrum SPF 30+, PA+++" },
    ],
    nightRoutine: [
      { step: 1, action: "Cleanse", detail: "Remove sunscreen and pollution" },
      { step: 2, action: "Treat", detail: "Optional: hydrating serum, or retinol from your 30s" },
      { step: 3, action: "Moisturise", detail: "A cream with ceramides" },
    ],
    checklist: [
      "Fix cleanser, moisturiser and sunscreen before adding serums.",
      "Use two finger lengths of sunscreen every morning.",
      "Add one optional active at a time.",
      "Give any change 6 to 12 weeks before judging it.",
    ],
  },
];

export function getGuideBySlug(slug: string): SkinGuide | undefined {
  return SKIN_GUIDES.find((g) => g.slug === slug);
}

export function getAllGuideSlugs(): string[] {
  return SKIN_GUIDES.map((g) => g.slug);
}
