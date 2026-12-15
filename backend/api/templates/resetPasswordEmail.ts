import {codeBox, emailLayout, escapeHtml, p} from './emailLayout';

type ResetPasswordEmailParams = {
  appName?: string;
  code: string;
  expiresMinutes: number;
  recipientName?: string;
};

export function resetPasswordEmailTemplate({
  appName = 'SchedFlow',
  code,
  expiresMinutes,
  recipientName
}: ResetPasswordEmailParams) {
  const name = recipientName?.trim();
  const subject = `Reset your ${appName} password`;
  const ignore = `Didn't ask to reset your password? You can ignore this email; your password stays the same.`;

  const text =
    `${name ? `Hi ${name},` : 'Hi,'}\n\n` +
    `We received a request to reset your ${appName} password. Enter this code on the reset page:\n\n` +
    `${code}\n\n` +
    `The code expires in ${expiresMinutes} minutes. Never share it with anyone.\n\n` +
    `${ignore}\n\n` +
    `The ${appName} Team`;

  const html = emailLayout({
    appName,
    title: subject,
    preheader: `Your reset code expires in ${expiresMinutes} minutes.`,
    heading: 'Reset your password',
    body:
      p(name ? `Hi ${escapeHtml(name)},` : 'Hi,') +
      p(`We received a request to reset your ${escapeHtml(appName)} password. Enter this code on the reset page.`) +
      codeBox(code, expiresMinutes) +
      p('Never share this code with anyone.', 'font-size:13px;color:#64748b;'),
    footerNote: escapeHtml(ignore)
  });

  return {subject, text, html};
}
