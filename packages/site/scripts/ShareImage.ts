import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const [url = 'http://127.0.0.1:5199/'] = process.argv.slice(2);

const size = { width: 1200, height: 630 };

const titleAndMapOnly = `
  header p, header form, header form + div, header > div:last-child { display: none !important; }
  header { min-height: ${size.height}px !important; }
  header > div:first-child { width: calc(100% - 4rem) !important; padding-block: 2rem 1rem !important; }
  h1 { font-size: 3.9rem !important; white-space: nowrap; }
`;

const playedShare = 0.86;

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});

const page = await browser.newPage({ viewport: size, deviceScaleFactor: 1 });

await page.goto(url);

await page.addStyleTag({ content: titleAndMapOnly });

const position = page.getByLabel('Position in the run').first();

await position.waitFor({ state: 'attached' });

await page.waitForFunction(
  (share) => {
    const input = document.querySelector('input[type="range"]');

    return input instanceof HTMLInputElement && Number(input.value) / Number(input.max) >= share;
  },
  playedShare,
  { polling: 'raf' }
);

await page.screenshot({
  path: fileURLToPath(new URL('../static/share.png', import.meta.url)),
});

await browser.close();
