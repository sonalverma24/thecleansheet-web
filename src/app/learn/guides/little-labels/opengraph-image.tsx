import { renderLittleLabelsOg } from "./_og/render";

export const runtime = "nodejs";
export const alt = "Little Labels by The Clean Sheet: every bottle says gentle, here is how to know. A baby care guide for ages 0 to 3.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return renderLittleLabelsOg();
}
