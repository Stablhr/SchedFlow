export const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const BRAND = '#2563eb';
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,Helvetica,sans-serif";

export const p = (html: string, style = '') =>
  `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#374151;${style}">${html}</p>`;

export const button = (href: string, label: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px auto;"><tr><td style="border-radius:10px;background:${BRAND};">` +
  `<a href="${escapeHtml(href)}" style="display:inline-block;padding:13px 28px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px;">${label}</a>` +
  `</td></tr></table>`;

export const codeBox = (code: string, expiresMinutes: number) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 20px;"><tr><td align="center" style="padding:20px;border-radius:12px;background:#eff6ff;border:1px solid #bfdbfe;">` +
  `<div style="font-family:'SFMono-Regular',Consolas,Menlo,monospace;font-size:32px;font-weight:700;letter-spacing:10px;color:#1e3a8a;">${escapeHtml(code)}</div>` +
  `<div style="margin-top:8px;font-size:13px;color:#1e40af;">Expires in ${expiresMinutes} minutes</div>` +
  `</td></tr></table>`;

// Table-based so it renders the same in Gmail, Outlook and phone mail apps.
export function emailLayout({
  appName,
  title,
  preheader,
  heading,
  body,
  footerNote
}: {
  appName: string;
  title: string;
  preheader: string;
  heading: string;
  body: string;
  footerNote: string;
}) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light only" />
    <title>${escapeHtml(title)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f1f4f9;font-family:${FONT};">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f4f9;">
      <tr><td align="center" style="padding:32px 16px;">
        <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
          <tr><td style="background:${BRAND};background-image:linear-gradient(135deg,${BRAND},#1e40af);padding:24px 32px;">
            <div style="font-size:20px;font-weight:800;color:#ffffff;letter-spacing:-0.3px;">${escapeHtml(appName)}</div>
            <div style="margin-top:2px;font-size:13px;color:#dbeafe;">A little clarity. A better flow.</div>
          </td></tr>
          <tr><td style="padding:32px;">
            <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#0f172a;">${heading}</h1>
            ${body}
          </td></tr>
          <tr><td style="padding:20px 32px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;line-height:1.6;color:#64748b;">
            ${footerNote}<br />
            ${escapeHtml(appName)} tracks task activity, not online presence.
          </td></tr>
        </table>
        <div style="margin-top:16px;font-size:12px;color:#94a3b8;">© ${new Date().getFullYear()} ${escapeHtml(appName)}</div>
      </td></tr>
    </table>
  </body>
</html>`;
}
