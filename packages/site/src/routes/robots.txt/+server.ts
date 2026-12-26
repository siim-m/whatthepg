import { publicAddress } from '#lib/guide/Address.server.ts';

export const prerender = true;

export const GET = () => {
  const address = publicAddress();
  const rules = address ? 'Allow: /\nSitemap: ' + address + 'sitemap.xml' : 'Disallow: /';

  return new Response('User-agent: *\n' + rules + '\n', {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
