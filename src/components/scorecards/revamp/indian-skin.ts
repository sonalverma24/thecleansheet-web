/* "How does it work for Indian skin?" from the stored India paragraph. The paragraph mixes skin and weather with prices, shops and advertising rules, which
   the page covers elsewhere, so only the sentences about skin, hair and weather are kept, in the analysis's own words. Null when there is none. Pure. */

const ABOUT = /climat|humid|\bheat\b|\bhot\b|summer|monsoon|winter|\bUV\b|weather|skin ?(tone|type)|fitzpatrick|pigment|white.?cast|pollution|sweat|sebum|hard water|tropical|scalp|indian skin/i;
const ELSEWHERE = /₹|\bRs\b|\bINR\b|pric(e|ed|ing)\b|cost|afford|budget|discount|value for|ASCI|CDSCO|regulat|complian|platform|Nykaa|Amazon|Flipkart|e-commerce|market|\bclaim|\bbrand|position|concern for Indian consumers|transparen|certificat|lab report|popular|preservative/i;

const clean = (s: string): string => {
  const t = s
    .replace(/ is (?:well[- ])?positioned (?:well )?for the Indian (?:market|climate), (offer|target)ing /i, " $1s ")
    .replace(/ is (?:well[- ])?positioned (?:well )?for the Indian market with (a )?/i, " has $1")
    .replace(/ is (?:well[- ])?positioned (?:well )?for the Indian market, addressing /i, " addresses ")
    .replace(/\ban affordable,? (?=[a-z])/i, "a ")
    .replace(/\ba popular (?=[A-Z])/, "a ")
    .replace(/higher Fitzpatrick skin types/i, "deeper skin tones")
    .replace(/ is positioned as /i, " is sold as ")
    .replace(/ is positioned for /i, " is aimed at ")
    .replace(/, (?:particularly )?(?:for|which is) a key consumer need(?=\.)/i, "")
    .replace(/^However, /, "")
    .replace(/ \(Fitzpatrick(?: (?:skin )?types?)? III[-–]V\)/gi, "")
    .replace(/Fitzpatrick(?: (?:skin )?types?)? III[-–]V(?: skin(?: types?| tones?)?)?/gi, "medium to deep skin tones")
    .replace(/\bthe INCI\b(?: list)?/g, "the ingredient list")
    .replace(/\b(?:exceptionally|remarkably|extremely) (?=well)/g, "")
    .replace(/^Priced (?:accessibly |competitively )?(?:at|around)[^A-Za-z]*(?:Rs\.?|INR|₹)?\s*[\d,.]+(?:\s*(?:for|per)\s*[\d.]+\s*(?:ml|g|gm))?,\s*/i, "");
  return t.charAt(0).toUpperCase() + t.slice(1);
};

export function indianSkin(paragraph: string, max = 2): string | null {
  const sentences = paragraph.trim().split(/(?<!\bDrs?\.)(?<=[a-z)%'’”"][.!?])\s+(?=[A-Z'"“‘])/).map(clean);
  const kept = sentences.filter((s) => /[.!?]['"”’]?$/.test(s) && ABOUT.test(s) && !ELSEWHERE.test(s)).slice(0, max);
  return kept.length ? kept.join(" ") : null;
}
