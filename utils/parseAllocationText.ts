export interface ParsedAllocationText {
  bin: string | null;
  code: string | null;
}

export function parseAllocationText(text?: string | null): ParsedAllocationText {
  if (!text) {
    return { bin: null, code: null };
  }
  const raw = String(text);
  const binMatch = raw.match(/Bin\s+wall\s+#(\d+)(\s+shelf)?/i);
  const bin = binMatch
    ? `Bin wall #${binMatch[1]}${binMatch[2] ? ' shelf' : ''}`
    : null;
  const codeMatch = raw.match(/NOB\s*(\d+)/i);
  const code = codeMatch ? `NOB ${codeMatch[1]}` : null;
  return { bin, code };
}

export interface AllocationBinGroup<T> {
  label: string;
  wallNumber: number;
  items: T[];
}

export function groupAllocationsByBin<
  T extends { location_notes?: string | null; description?: string | null }
>(items: T[]): AllocationBinGroup<T>[] {
  const byLabel = new Map<string, AllocationBinGroup<T>>();
  for (const item of items) {
    const { bin } = parseAllocationText(item.location_notes || item.description);
    const label = bin ?? 'No bin label';
    let group = byLabel.get(label);
    if (!group) {
      const wallMatch = bin?.match(/#(\d+)/);
      const wallNumber = wallMatch ? Number(wallMatch[1]) : Number.MAX_SAFE_INTEGER;
      group = { label, wallNumber, items: [] };
      byLabel.set(label, group);
    }
    group.items.push(item);
  }
  return Array.from(byLabel.values()).sort((a, b) =>
    a.wallNumber !== b.wallNumber ? a.wallNumber - b.wallNumber : a.label.localeCompare(b.label)
  );
}
