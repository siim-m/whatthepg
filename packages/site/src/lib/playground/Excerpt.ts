/** A line of a statement, taken apart around the word that an error points at. */
export interface Excerpt {
  readonly before: string;
  /** Empty where the statement ended too soon. */
  readonly word: string;
  readonly after: string;
}

const mostAround = 80;

/** Finds the place in a statement that Postgres names in an error, in characters from 1. */
export const excerptAt = (sql: string, position: number): Excerpt => {
  const characters = Array.from(sql);
  const until = characters.slice(0, position - 1).join('');
  const from = characters.slice(position - 1).join('');
  const before = until.slice(until.lastIndexOf('\n') + 1);
  const rest = from.split('\n', 1)[0] ?? '';
  const word = /^(?:[\p{L}\p{N}_$.]+|"[^"]*"|'[^']*'|[^\p{L}\p{N}\s'"]+|\S)/u.exec(rest)?.[0] ?? '';
  const after = rest.slice(word.length);

  return {
    before: before.length > mostAround ? `…${before.slice(-mostAround)}` : before,
    word,
    after: after.length > mostAround ? `${after.slice(0, mostAround)}…` : after,
  };
};
