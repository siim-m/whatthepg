import { publicAddress } from '#lib/guide/Address.server.ts';
import { pages } from '#lib/guide/Site.ts';

export const prerender = true;

export const GET = () => {
  const address = publicAddress()?.replaceAll('&', '&amp;');
  const links = address ? pages.map((path) => '<url><loc>' + address + path + '</loc></url>') : [];

  return new Response(
    [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...links,
      '</urlset>',
    ].join('\n'),
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } }
  );
};
