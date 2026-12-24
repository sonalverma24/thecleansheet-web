import { ImageResponse } from "next/og";
import { readFileSync } from "fs";
import { join } from "path";

// Shared config + renderer for the site's social share images.
// This file lives in a private (underscore) folder so it is not a route;
// the actual opengraph-image / twitter-image route files import from here.
export const alt = "The Clean Sheet: before you buy, see the proof.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Brand assets loaded from disk at render time
const cooperLight = readFileSync(join(process.cwd(), "public/fonts/CooperBTW01-Light.ttf"));
const helvetica = readFileSync(join(process.cwd(), "public/fonts/helvetica-light-587ebe5a59211.ttf"));
const logo = readFileSync(join(process.cwd(), "src/app/_og/logo.png"));
const logoDataUri = `data:image/png;base64,${logo.toString("base64")}`;

// Same look and words as the home page hero. Everything sits inside the middle 630px on
// purpose: WhatsApp often shows a small square cut from the centre of the card.
export function renderOgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#FFFFFF",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logoDataUri} width={196} height={196} alt="" />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            fontFamily: "Cooper BT",
            fontSize: 92,
            lineHeight: 1.02,
            letterSpacing: -3.5,
            color: "#262525",
            marginTop: 26,
          }}
        >
          <span>Before you buy,</span>
          <span style={{ color: "#248179" }}>see the proof.</span>
        </div>
        <div style={{ display: "flex", fontFamily: "Helvetica", fontSize: 32, color: "#4A4848", marginTop: 30 }}>
          thecleansheet.in
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Cooper BT", data: cooperLight, weight: 300, style: "normal" },
        { name: "Helvetica", data: helvetica, weight: 300, style: "normal" },
      ],
    }
  );
}
