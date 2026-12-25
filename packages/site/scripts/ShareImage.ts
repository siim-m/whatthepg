import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { preview } from 'vite';

const size = { width: 1200, height: 630 };

const titleAndMapOnly = `
  header p, header form, header form ~ *, header > div:last-child { display: none !important; }
  header { min-height: ${size.height}px !important; padding-bottom: 1rem; }
  header > div:first-child { width: calc(100% - 4rem) !important; padding-block: 2rem 1rem !important; }
  h1 { font-size: 3.9rem !important; white-space: nowrap; }
`;

const playedShare = 0.86;

const server = await preview({ root: fileURLToPath(new URL('..', import.meta.url)) });

const [url] = server.resolvedUrls?.local ?? [];

if (url === undefined) throw new Error('The built site has no address');

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});

const page = await browser.newPage({ viewport: size, deviceScaleFactor: 1 });

await page.goto(url);

await page.addStyleTag({ content: titleAndMapOnly });

await page.waitForFunction(
  (share) => {
    const input = document.querySelector('header input[type="range"]');

    return input instanceof HTMLInputElement && Number(input.value) / Number(input.max) >= share;
  },
  playedShare,
  { polling: 'raf' }
);

await page.screenshot({
  path: fileURLToPath(new URL('../static/share.jpg', import.meta.url)),
  type: 'jpeg',
  quality: 90,
});

await browser.close();

await server.close();
