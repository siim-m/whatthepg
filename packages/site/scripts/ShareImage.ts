import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { reports } from '#lib/data/Reports.server.ts';
import { sampleOf } from '#lib/how-it-works/LimitExample.ts';
import { savedExample } from '#lib/how-it-works/SavedExample.server.ts';
import { brand, tagline } from '#lib/site/Site.ts';

const asset = (file: string) => fileURLToPath(new URL('../static/' + file, import.meta.url));

const font = (name: string) => {
  const file = new URL(
    `../node_modules/@fontsource-variable/${name}/files/${name}-latin-wght-normal.woff2`,
    import.meta.url
  );

  return 'data:font/woff2;base64,' + readFileSync(file).toString('base64');
};

const icon = readFileSync(asset('logo.svg'), 'utf8');
const favicon = icon.replace('<g ', '<rect width="64" height="64" rx="14" fill="#0d1014"/>\n  <g ');

const { example } = await savedExample(sampleOf(reports().summary.limit));
const { chart } = example;
const colors = ['#ffc38d', '#88c5fa', '#bc9bf4', '#7ae4be'];

const bars = chart.parts
  .map(({ path }, i) => `<path d="${path}" stroke="${colors[i]}" stroke-width="4.25" fill="none"/>`)
  .join('');

const marker = (chart.width * example.event) / chart.events;

const poster = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <style>
    @font-face { font-family:Overpass;src:url("${font('overpass')}");font-weight:100 900 }
    @font-face { font-family:Mono;src:url("${font('overpass-mono')}");font-weight:100 900 }
    * { box-sizing:border-box; margin:0 }
    body{ background:#0d1014; color:#f1f3f5; font:500 32px/1.35 Overpass; padding:48px 64px; }
    header{display:flex;align-items:center;gap:24px}
    header svg{width:107px; height:107px; margin-left:-11px}
    h1 { font-size:106px; font-weight:690; letter-spacing:-6px; line-height:1 }
    h1 span { color:#7ae4be }
    p{ font-size:37px; letter-spacing:-.7px; color:#d5dde6; width:1072px; margin:21px 0 0; text-wrap:balance }
    .trace{ display:block; position:absolute; width:1072px; height:170px; bottom:151px; left:64px; overflow:visible }
    footer{ position:absolute; display:flex; align-items:center; justify-content:space-between; left:64px; right:64px; bottom:58px; font:500 26px/1.2 Mono; color:#bdc6d1; background:#1b2128; padding:20px 26px; border-left:5px solid #ffd183 }
    b{ color:#ffd183; font-weight:570 } i{ color:#7ae4be; font-style:normal } em{ color:#ffc38d; font-style:normal }
  </style>
</head>
<body>
  <header>${icon}<h1>${brand.replace('PG?', '<span>PG?</span>')}</h1></header>
  <p>${tagline.replace('. ', '.<br>')}</p>
  <svg class="trace" viewBox="0 0 ${chart.width} ${chart.height}" preserveAspectRatio="none">
    ${bars}
    <path d="M${marker} 0V${chart.height}" stroke="#ffd183" stroke-width="2.4"/>
    <path d="M${marker - 9} 0h18l-9 19Z" fill="#ffd183"/>
  </svg>
  <footer>
    <span>LIMIT 34</span><span>${example.file.split('/').at(-1)} · <b>${example.line}</b></span>
    <span><i>${example.left}</i> &lt; <em>${example.right}</em> → ${String(example.passed)}</span>
  </footer>
</body></html>`;

const browser = await chromium.launch({ channel: 'chrome' });

try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(poster);
  await page.evaluate(() => document.fonts.ready);

  const clipped = await page.evaluate(() => {
    const paragraph = document.querySelector('p');
    const chart = document.querySelector('.trace');

    return (
      !paragraph ||
      !chart ||
      paragraph.getBoundingClientRect().bottom >= chart.getBoundingClientRect().top ||
      document.body.scrollWidth > innerWidth
    );
  });

  if (clipped) throw new Error('The preview text does not fit above the recorded query.');
  await page.screenshot({ path: asset('share.jpg'), type: 'jpeg', quality: 94 });

  writeFileSync(asset('favicon.svg'), favicon);

  for (const [file, size] of [
    ['favicon.png', 96],
    ['apple-touch-icon.png', 180],
    ['logo.png', 1024],
  ] as const) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(
      `<!doctype html><style>body{margin:0;background:${size === 180 ? '#0d1014' : 'transparent'}}svg{display:block;width:100%}</style>${file === 'favicon.png' ? favicon : icon}`
    );
    await page.screenshot({ path: asset(file), type: 'png', omitBackground: true });
  }
} finally {
  await browser.close();
}
