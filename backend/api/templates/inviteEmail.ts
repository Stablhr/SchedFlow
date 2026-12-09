type InviteEmailParams = {
  appName?: string;
  workspaceName: string;
  recipientName: string;
  link: string;
};

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function inviteEmailTemplate({
  appName = 'SchedFlow',
  workspaceName,
  recipientName,
  link
}: InviteEmailParams) {
  const subject = `You're invited to ${workspaceName} on ${appName}`;
  const ws = escapeHtml(workspaceName);
  const name = escapeHtml(recipientName.trim());

  const text =
    `Hi ${recipientName.trim()},\n\n` +
    `You've been invited to join ${workspaceName} on ${appName}. Open the link below to set your password and get started:\n\n` +
    `${link}\n\n` +
    `This link expires in 7 days. If you weren't expecting this invitation, you can safely ignore this email.\n\n` +
    `The ${appName} Team`;

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f5f7fb;font-family:Arial,Helvetica,sans-serif;">
    <div style="max-width:520px;margin:0 auto;padding:24px;">
      <div style="background:#ffffff;border-radius:14px;padding:24px;border:1px solid #e7eaf2;">
        <div style="font-size:18px;font-weight:700;color:#111827;">${appName}</div>
        <div style="margin-top:12px;font-size:14px;color:#374151;line-height:1.5;">Hi ${name},</div>
        <div style="margin-top:10px;font-size:14px;color:#374151;line-height:1.5;">
          You've been invited to join <strong>${ws}</strong> on ${appName}. Set your password to get started.
        </div>
        <div style="margin:22px 0;text-align:center;">
          <a href="${link}" style="display:inline-block;padding:12px 22px;background:#2563eb;color:#ffffff;text-decoration:none;border-radius:10px;font-size:14px;font-weight:700;">Accept invitation</a>
        </div>
        <div style="font-size:12px;color:#6b7280;line-height:1.5;word-break:break-all;">Or paste this link into your browser: ${link}</div>
        <div style="margin-top:14px;font-size:13px;color:#6b7280;line-height:1.5;">
          This link expires in 7 days. If you weren't expecting this invitation, you can safely ignore this email.
        </div>
      </div>
    </div>
  </body>
</html>`;

  return {subject, text, html};
}
