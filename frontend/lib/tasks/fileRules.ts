// No imports on purpose: fileRules.check.ts runs this file directly with plain Node.
export const ACCEPT = '.pdf,.png,.jpg,.jpeg,.docx,.xlsx';
export const MAX_BYTES = 10 * 1024 * 1024;
export const MAX_FILES = 5;

// Returns a message naming the offending file, or null when the batch is fine.
export function validateFiles(
  current: {name: string; size: number}[],
  added: {name: string; size: number}[]
): string | null {
  const exts = ACCEPT.split(',');
  for (const f of added) {
    const ext = f.name.slice(f.name.lastIndexOf('.')).toLowerCase();
    if (!exts.includes(ext))
      return `${f.name} is not a supported file type. Use PDF, PNG, JPG, DOCX or XLSX.`;
    if (f.size > MAX_BYTES) return `${f.name} is larger than 10 MB.`;
  }
  if (current.length + added.length > MAX_FILES)
    return `You can attach up to ${MAX_FILES} files.`;
  return null;
}
