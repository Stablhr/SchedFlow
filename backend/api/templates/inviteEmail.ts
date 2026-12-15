import {button, emailLayout, escapeHtml, p} from './emailLayout';

type InviteEmailParams = {
  appName?: string;
  workspaceName: string;
  recipientName: string;
  link: string;
};

export function inviteEmailTemplate({
  appName = 'SchedFlow',
  workspaceName,
  recipientName,
  link
}: InviteEmailParams) {
  const subject = `You're invited to join ${workspaceName} on ${appName}`;
  const name = recipientName.trim();
  const ignore = `Weren't expecting this? You can ignore this email; nothing happens unless you accept.`;

  const text =
    `Hi ${name},\n\n` +
    `You've been invited to join ${workspaceName} on ${appName}, where your team assigns tasks, tracks progress and reviews finished work.\n\n` +
    `Accept the invitation and set your password here:\n${link}\n\n` +
    `This link expires in 7 days and works once.\n\n` +
    `${ignore}\n\n` +
    `The ${appName} Team`;

  const html = emailLayout({
    appName,
    title: subject,
    preheader: `Join ${workspaceName} on ${appName}. The link expires in 7 days.`,
    heading: `Join ${escapeHtml(workspaceName)}`,
    body:
      p(`Hi ${escapeHtml(name)},`) +
      p(`You've been invited to join <strong>${escapeHtml(workspaceName)}</strong> on ${escapeHtml(appName)}, where your team assigns tasks, tracks progress and reviews finished work.`) +
      button(link, 'Accept invitation') +
      p('This link expires in 7 days and works once.', 'font-size:13px;color:#64748b;text-align:center;') +
      p(`Button not working? Paste this link into your browser:<br /><span style="word-break:break-all;color:#2563eb;">${escapeHtml(link)}</span>`, 'font-size:12px;color:#64748b;'),
    footerNote: escapeHtml(ignore)
  });

  return {subject, text, html};
}
