import { readFileSync, readdirSync, statSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Replay } from '@whatthepg/engine/verify/Statements';
import * as Atlas from '@whatthepg/trace/Atlas';
import * as Schema from 'effect/Schema';
import { publicAddress } from '#lib/guide/Address.server.ts';
import { brand, pages, tagline } from '#lib/guide/Site.ts';

const address = publicAddress();
const base = new URL(address ?? 'https://preview.invalid/');

const target = new URL('../build/', import.meta.url);
const file = (path: string) => new URL(path, target);
const read = (path: string) => readFileSync(file(path), 'utf8');
const readPacked = (path: string) => gunzipSync(readFileSync(file(path + '.gz')));

const requireFile = (name: string) => {
  const stat = statSync(file(name));

  if (!stat.isFile() || !stat.size) throw new Error('Missing or empty file in release: ' + name);
};

const includes = (name: string, source: string, required: string) => {
  if (!source.includes(required)) throw new Error(name + ' is missing ' + required);
};

const expectedHtml = new Set([...pages.map((page) => (page || 'index') + '.html'), '404.html']);
const all = readdirSync(target, { recursive: true, encoding: 'utf8' });

for (const name of all) {
  if (name.endsWith('.html') && !expectedHtml.has(name))
    throw new Error('Unexpected public page: ' + name);

  if (name.endsWith('.map') || name.startsWith('.env') || name.startsWith('.git/'))
    throw new Error('Unexpected file in static output: ' + name);
}

const robots = read('robots.txt');
const sitemap = read('sitemap.xml');

if (address) {
  includes('robots.txt', robots, 'Sitemap: ' + address + 'sitemap.xml');

  if (robots.includes('Disallow: /')) throw new Error('The release blocks indexing.');
} else {
  includes('robots.txt', robots, 'Disallow: /');

  if (sitemap.includes('<loc>'))
    throw new Error('A private preview must not advertise public URLs.');
}

const titles = new Set<string>();

for (const path of pages) {
  const filename = (path || 'index') + '.html';
  const page = read(filename);
  const title = page.match(/<title>(.*?)<\/title>/u)?.[1];

  if (!title || !title.includes(brand) || titles.has(title))
    throw new Error('Invalid title on ' + filename);
  titles.add(title);

  const url = new URL(path, base);

  if (address) {
    if (/noindex|localhost|\.ts\.net|127\.0\.0\.1|Watch your query/iu.test(page))
      throw new Error('Private or outdated content in ' + filename);
    includes(filename, page, 'rel="canonical" href="' + url.href + '"');
    includes(filename, page, 'property="og:url" content="' + url.href + '"');
    includes(filename, page, 'property="og:image" content="' + address + 'share.jpg"');
    includes('sitemap.xml', sitemap, '<loc>' + url.href + '</loc>');
  } else {
    includes(filename, page, 'name="robots" content="noindex"');

    if (page.includes('rel="canonical"'))
      throw new Error('Unexpected public canonical URL in ' + filename);
  }

  if (!path) includes(filename, page, tagline);
  requireFile((path ? path + '/' : '') + '__data.json');

  for (const entry of page.matchAll(/\b(?:href|src)="([^"]+)"/gu)) {
    if (!entry[1]) continue;
    const link = new URL(entry[1], url);

    if (link.origin !== base.origin) continue;
    const local = link.pathname.slice(base.pathname.length);
    const destination = local || 'index';
    const html = destination + '.html';

    if (!expectedHtml.has(html)) requireFile(local);
    else if (link.hash) includes(html, read(html), 'id="' + link.hash.slice(1) + '"');
  }
}

for (const asset of [
  'logo.svg',
  'logo.png',
  'favicon.svg',
  'favicon.png',
  'apple-touch-icon.png',
  'share.jpg',
  'postgresql-license.txt',
  'third-party-licenses.txt',
  'engine/check.json',
  'engine/sizes.json',
])
  requireFile(asset);

if (read('license.txt') !== readFileSync(new URL('../../../LICENSE', import.meta.url), 'utf8'))
  throw new Error('The public MIT license differs from the repository.');

const replay = Schema.decodeSync(Schema.fromJsonString(Replay))(read('engine/replay.json'));

if (
  !replay.statements ||
  !replay.plans ||
  replay.sameReplies !== replay.statements ||
  replay.samePlans !== replay.plans
)
  throw new Error('The native replay did not match the recorded examples.');

for (const path of [
  'engine/postgres.wasm',
  'engine/shop.tar',
  'recordings/sixth.bin',
  'recordings/limit.bin',
  'recordings/pages.bin',
  'recordings/already.bin',
  'recordings/lookup.bin',
]) {
  if (!readPacked(path).length) throw new Error('Empty compressed data: ' + path);
}

const atlas = Schema.decodeSync(Schema.fromJsonString(Atlas.Index))(
  readPacked('atlas/index.json').toString('utf8')
);

for (const index of new Set(atlas.fileOf)) {
  requireFile('atlas/files/' + index + '.json.gz');
  requireFile('atlas/source/' + index + '.txt.gz');
}

console.log(
  'Verified ' +
    titles.size +
    ' pages, ' +
    replay.statements +
    ' replies, ' +
    replay.plans +
    ' plans and ' +
    atlas.files.length +
    ' PostgreSQL source files for ' +
    (address ?? 'a private preview')
);
