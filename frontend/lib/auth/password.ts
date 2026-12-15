// Mirrors backend/api/dtos passwordSchema; keep both in step.
export const PASSWORD_RULES = [
  {label: 'At least 8 characters', test: (p: string) => p.length >= 8, error: 'Password must be at least 8 characters.'},
  {label: 'One uppercase letter', test: (p: string) => /[A-Z]/.test(p), error: 'Password must contain at least one uppercase letter.'},
  {label: 'One lowercase letter', test: (p: string) => /[a-z]/.test(p), error: 'Password must contain at least one lowercase letter.'},
  {label: 'One number', test: (p: string) => /\d/.test(p), error: 'Password must contain at least one digit.'},
  {label: 'One special character', test: (p: string) => /[^A-Za-z0-9]/.test(p), error: 'Password must contain at least one special character.'}
];

export function getPasswordRuleError(p: string): string | null {
  return PASSWORD_RULES.find(r => !r.test(p))?.error ?? null;
}
