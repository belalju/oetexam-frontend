/** A marked stretch of text, as character offsets [start, end). */
export interface Mark {
  start: number;
  end: number;
}

/** Adds a mark, merging it with any marks it overlaps or touches. */
export function addMark(marks: Mark[], added: Mark): Mark[] {
  const merged = { ...added };
  const separate: Mark[] = [];
  for (const m of marks) {
    if (m.end < added.start || m.start > added.end) {
      separate.push(m);
    } else {
      merged.start = Math.min(merged.start, m.start);
      merged.end = Math.max(merged.end, m.end);
    }
  }
  return [...separate, merged].sort((a, b) => a.start - b.start);
}

/** Clears a stretch, trimming or splitting the marks it overlaps. */
export function removeMark(marks: Mark[], removed: Mark): Mark[] {
  return marks.flatMap((m) => {
    if (m.end <= removed.start || m.start >= removed.end) return [m];
    return [
      { start: m.start, end: removed.start },
      { start: removed.end, end: m.end },
    ].filter((part) => part.start < part.end);
  });
}
