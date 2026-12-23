/* The look shared by both scorecard result emails: tables and inline styles, in the same branding as the
   guide email. Everything passed in is our own text, never something a visitor typed. */

export const SITE = "https://thecleansheet.in";
export const TEAL = "#248179";
export const INK = "#262525";
export const GREY = "#767373";
export const DISPLAY = "'Cooper BT', Georgia, 'Times New Roman', serif";
export const SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";

export interface EmailAction { label: string; href: string; note: string }

interface Result { label: string; overall: number; tier: string; opening: string; areas: { name: string; score: number }[]; action: EmailAction; disclaimer: string }

export function resultEmailHtml(r: Result, middle: string): string {
  const bars = r.areas.map((a) => `
        <tr><td style="padding:10px 0 4px;font-family:${SANS};font-size:14px;color:${INK};">${a.name}</td><td align="right" style="padding:10px 0 4px;font-family:${SANS};font-size:14px;color:${INK};">${a.score}</td></tr>
        <tr><td colspan="2"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#E3EFED;"><tr>${a.score > 0 ? `<td width="${a.score}%" style="height:6px;line-height:6px;font-size:0;background:${TEAL};">&nbsp;</td>` : ""}${a.score < 100 ? `<td style="height:6px;line-height:6px;font-size:0;">&nbsp;</td>` : ""}</tr></table></td></tr>`).join("");
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${r.label}</title>
<style>
  @font-face { font-family: 'Cooper BT'; font-weight: 300; src: url('${SITE}/fonts/CooperBTW01-Light.woff2') format('woff2'); }
  @media (max-width: 620px) { .card { border-radius: 0 !important; } .pad { padding-left: 24px !important; padding-right: 24px !important; } }
</style>
</head>
<body style="margin:0;padding:0;background:#F4F8F7;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F8F7;">
<tr><td align="center" style="padding:32px 12px;">
  <table role="presentation" class="card" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:24px;overflow:hidden;">
    <tr><td class="pad" style="padding:28px 40px 20px;">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td style="vertical-align:middle;"><img src="${SITE}/email/logo.png" width="44" height="44" alt="" style="display:block;border-radius:50%;"></td>
        <td style="vertical-align:middle;padding-left:12px;font-family:${DISPLAY};font-size:20px;color:${INK};">The Clean Sheet</td>
      </tr></table>
    </td></tr>
    <tr><td class="pad" style="background:#EDF8F7;padding:32px 40px;text-align:center;">
      <div style="font-family:${SANS};font-size:14px;color:${TEAL};">${r.label}</div>
      <div style="font-family:${DISPLAY};font-weight:300;font-size:56px;line-height:1.1;color:${INK};padding-top:8px;">${r.overall}<span style="font-size:22px;color:${GREY};"> out of 100</span></div>
      <div style="font-family:${DISPLAY};font-weight:300;font-size:24px;color:${INK};padding-top:6px;">${r.tier}</div>
      <div style="font-family:${SANS};font-size:16px;line-height:1.5;color:${INK};padding-top:10px;">${r.opening}</div>
    </td></tr>
    <tr><td class="pad" style="padding:24px 40px 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${bars}
    </table></td></tr>
${middle}
    <tr><td class="pad" style="padding:28px 40px 36px;">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:12px;background:${TEAL};"><a href="${r.action.href}" style="display:inline-block;padding:14px 28px;font-family:${SANS};font-size:15px;color:#ffffff;text-decoration:none;">${r.action.label}</a></td></tr></table>
      <div style="font-family:${SANS};font-size:14px;line-height:1.6;color:${GREY};padding-top:12px;">${r.action.note}</div>
    </td></tr>
  </table>
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;"><tr><td style="padding:20px 24px;text-align:center;font-family:${SANS};font-size:12px;line-height:1.6;color:${GREY};">
    ${r.disclaimer}<br>
    You’re getting this because this address was entered in the scorecard on thecleansheet.in. If that wasn’t you, you can ignore it.<br>
    <a href="${SITE}/privacy-policy" style="color:${GREY};">Privacy policy</a> · <a href="mailto:hello@thecleansheet.in" style="color:${GREY};">hello@thecleansheet.in</a> · The Clean Sheet™, Gurugram, India
  </td></tr></table>
</td></tr>
</table>
</body>
</html>`;
}
