import {codeBox, emailLayout, escapeHtml, p} from './emailLayout';

type VerificationCodeEmailParams = {
  appName?: string;
  code: string;
  expiresMinutes: number;
  recipientName?: string;
};

export function verificationCodeEmailTemplate({
  appName = 'SchedFlow',
  code,
  expiresMinutes,
  recipientName
}: VerificationCodeEmailParams) {
  const name = recipientName?.trim();
  const subject = `Your ${appName} verification code`;
  const ignore = `Didn't sign up for ${appName}? You can ignore this email; no account is created without this code.`;

  const text =
    `${name ? `Hi ${name},` : 'Hi,'}\n\n` +
    `Welcome to ${appName}! Enter this code on the verification page to finish creating your account:\n\n` +
    `${code}\n\n` +
    `The code expires in ${expiresMinutes} minutes. Never share it with anyone; ${appName} will never ask you for it.\n\n` +
    `${ignore}\n\n` +
    `The ${appName} Team`;

  const html = emailLayout({
    appName,
    title: subject,
    preheader: `Your code is ${code}. It expires in ${expiresMinutes} minutes.`,
    heading: 'Confirm your email',
    body:
      p(name ? `Hi ${escapeHtml(name)},` : 'Hi,') +
      p(`Welcome to ${escapeHtml(appName)}! Enter this code on the verification page to finish creating your account.`) +
      codeBox(code, expiresMinutes) +
      p(`Never share this code with anyone. ${escapeHtml(appName)} will never ask you for it.`, 'font-size:13px;color:#64748b;'),
    footerNote: escapeHtml(ignore)
  });

  return {subject, text, html};
}
