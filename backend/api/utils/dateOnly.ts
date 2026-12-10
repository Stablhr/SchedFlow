export const toDateOnly = (d: Date) => d.toISOString().slice(0, 10);

// UTC midnight, so the stored value never shifts with the server timezone.
export const fromDateOnly = (s: string) => new Date(`${s}T00:00:00.000Z`);
