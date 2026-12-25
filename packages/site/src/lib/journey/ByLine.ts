// WARNING: `Map.groupBy` does the same, but iPhones that stop at iOS 16 don't have it.
/** Sorts notes by the line of code that they are about. */
export const byLine = <A extends { readonly line: number }>(
  notes: Iterable<A>
): ReadonlyMap<number, ReadonlyArray<A>> => {
  const groups = new Map<number, Array<A>>();

  for (const note of notes) {
    const known = groups.get(note.line);

    if (known === undefined) groups.set(note.line, [note]);
    else known.push(note);
  }

  return groups;
};
