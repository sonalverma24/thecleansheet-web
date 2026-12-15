import { ImageResponse } from "next/og";
import { readFileSync } from "fs";
import { join } from "path";

// Share card for the Little Labels guide, so links to it (WhatsApp, Instagram, Meta ads, X)
// show the guide rather than the site-wide The Clean Sheet card. Private folder: not a route.
export const alt = "Little Labels by The Clean Sheet: every bottle says gentle, here is how to know. A baby care guide for ages 0 to 3.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const TEAL = "#248179";
const CORAL = "#EF665C";
const INK = "#262525";

const cooperLight = readFileSync(join(process.cwd(), "public/fonts/CooperBTW01-Light.ttf"));
const helvetica = readFileSync(join(process.cwd(), "public/fonts/helvetica-light-587ebe5a59211.ttf"));
// The bath illustration from the guide cover (public/images/little-labels/page-cover.webp), as PNG.
const art = readFileSync(join(process.cwd(), "src/app/learn/guides/little-labels/_og/art.png"));
const artUri = `data:image/png;base64,${art.toString("base64")}`;

const chip = {
  display: "flex",
  alignItems: "center",
  fontFamily: "Helvetica",
  fontSize: 20,
  letterSpacing: 2,
  textTransform: "uppercase" as const,
  color: TEAL,
  border: "2px solid #B9B6B6",
  borderRadius: 999,
  padding: "8px 22px",
  marginRight: 12,
};

export function renderLittleLabelsOg() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", background: "#FFFFFF", padding: "0 56px 0 80px" }}>
        <div style={{ display: "flex", flexDirection: "column", width: 600 }}>
          <div style={{ display: "flex", fontFamily: "Helvetica", fontSize: 22, letterSpacing: 6, color: "#8E8B8B" }}>
            THE CLEAN SHEET™
          </div>
          <div style={{ display: "flex", fontFamily: "Cooper", fontSize: 118, lineHeight: 1.05, color: TEAL, marginTop: 14 }}>
            little labels.
          </div>
          <div style={{ display: "flex", flexDirection: "column", fontFamily: "Cooper", fontSize: 44, lineHeight: 1.25, color: INK, marginTop: 18 }}>
            <div style={{ display: "flex" }}>
              Every bottle says<span style={{ color: CORAL, marginLeft: 12 }}>gentle</span>.
            </div>
            <div style={{ display: "flex" }}>Here is how to know.</div>
          </div>
          <div style={{ display: "flex", marginTop: 36 }}>
            <div style={chip}>Baby care guide</div>
            <div style={chip}>Ages 0 to 3</div>
          </div>
        </div>
        <div style={{ display: "flex", flex: 1, justifyContent: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={artUri} width={500} height={493} alt="" />
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Cooper", data: cooperLight, weight: 300, style: "normal" },
        { name: "Helvetica", data: helvetica, weight: 300, style: "normal" },
      ],
    },
  );
}
