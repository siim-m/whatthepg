const almost = 99;

/** How much of a download has arrived; it stays short of 100%, because what arrived still has to be unpacked. */
export const percentOf = (received: number, total: number): number =>
  // WARNING: some web servers unpack the files on the way out, and then more bytes arrive than there are to fetch.
  total === 0 ? 0 : Math.min(almost, Math.floor((received / total) * 100));
