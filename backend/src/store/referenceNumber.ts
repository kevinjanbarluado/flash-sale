export function formatReferenceNumber(seq: number): string {
  return `FS-${String(seq).padStart(6, '0')}`;
}
