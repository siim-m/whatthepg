/** A build with no public URL is a private preview, even when served over HTTPS. */
export const publicAddress = (): string | undefined => {
  const given = process.env['SITE_URL']?.trim();

  if (!given) return undefined;
  const url = new URL(given);

  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash)
    throw new Error(
      'SITE_URL must be an HTTPS address without credentials, a query or a fragment.'
    );

  if (!url.pathname.endsWith('/')) url.pathname += '/';

  return url.href;
};
