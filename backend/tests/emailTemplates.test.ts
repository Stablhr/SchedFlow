import {inviteEmailTemplate} from '../api/templates/inviteEmail';
import {verificationCodeEmailTemplate} from '../api/templates/verificationCodeEmail';
import {resetPasswordEmailTemplate} from '../api/templates/resetPasswordEmail';

describe('email templates', () => {
  it('verification email shows the code, expiry and escapes the name', () => {
    const t = verificationCodeEmailTemplate({code: '123456', expiresMinutes: 10, recipientName: '<b>Ana</b>'});
    expect(t.subject).toBe('Your SchedFlow verification code');
    expect(t.html).toContain('123456');
    expect(t.html).toContain('Expires in 10 minutes');
    expect(t.html).toContain('&lt;b&gt;Ana&lt;/b&gt;');
    expect(t.html).not.toContain('<b>Ana</b>');
    expect(t.text).toContain('123456');
  });

  it('reset email shows the code', () => {
    const t = resetPasswordEmailTemplate({code: '654321', expiresMinutes: 10});
    expect(t.subject).toBe('Reset your SchedFlow password');
    expect(t.html).toContain('654321');
    expect(t.html).toContain('Hi,');
  });

  it('invite email links to the invite and escapes workspace and name', () => {
    const link = 'http://localhost:3000/accept-invite?token=abc&x=1';
    const t = inviteEmailTemplate({workspaceName: 'R&D <Team>', recipientName: ' Ben ', link});
    expect(t.subject).toBe("You're invited to join R&D <Team> on SchedFlow");
    expect(t.html).toContain('R&amp;D &lt;Team&gt;');
    expect(t.html).toContain('href="http://localhost:3000/accept-invite?token=abc&amp;x=1"');
    expect(t.html).toContain('Hi Ben,');
    expect(t.text).toContain(link);
  });
});
