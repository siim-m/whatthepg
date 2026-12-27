import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { type Browser, chromium, firefox, type Locator, type Page, webkit } from 'playwright';
import { preview, type PreviewServer } from 'vite';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { brand, tagline } from '../src/lib/guide/Site.ts';

const browsers = {
  chrome: () => chromium.launch({ channel: 'chrome' }),
  firefox: () => firefox.launch(),
  webkit: () => webkit.launch(),
};

const isBrowser = (name: string): name is keyof typeof browsers => name in browsers;
const chosen = process.env['BROWSER'] ?? 'chrome';
const captures = process.env['WTPG_SCREENSHOTS'];
const patience = { timeout: 30_000 };
const root = fileURLToPath(new URL('..', import.meta.url));
let server: PreviewServer;
let browser: Browser;
let address: string;

beforeAll(async () => {
  if (!isBrowser(chosen)) throw new Error('Unsupported browser ' + chosen);
  server = await preview({ root, preview: { host: '127.0.0.1', port: 0 } });
  const base = server.resolvedUrls?.local[0];

  if (!base) throw new Error('No preview address');
  address = base;
  browser = await browsers[chosen]();

  if (captures) mkdirSync(captures, { recursive: true });
});

afterAll(async () => {
  await browser?.close();
  await server?.close();
});

describe.each([
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'phone', width: 390, height: 844 },
])('What the PG? on $name', ({ width, height, name }) => {
  let page: Page;
  const complaints: string[] = [];
  const requested: string[] = [];

  const go = async (path = '') => {
    await page.goto(new URL(path, address).href);
    await page.locator('.studio[data-ready]').waitFor(patience);
  };

  const button = (label: string) => page.getByRole('button', { name: label, exact: true });
  const press = async (label: string) => button(label).click(patience);

  const shows = (section: Locator, text: RegExp): Promise<void> =>
    section
      .getByText(new RegExp(text.source.replaceAll(' ', String.raw`\s+`), 'u'))
      .first()
      .waitFor(patience);

  const currentLine = async (line: number) => {
    await page.locator('.line.current[data-line="' + line + '"]').waitFor(patience);
  };

  const fits = async () => {
    const overflow = await page.evaluate(() => {
      const body = document.documentElement;

      const clipped = [
        ...document.querySelectorAll(
          '.topbar .inner,.hero,.grid,.card,.launchpad,.panel-box,.controls-bar,.mobile-tabs,.legend,.source .steps'
        ),
      ]
        .filter((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1)
        .map((el) => el.getAttribute('class') ?? el.tagName);

      if (body.scrollWidth > innerWidth + 1) clipped.push('document');

      return clipped;
    });

    expect(overflow).toEqual([]);
  };

  const capture = async (label: string) => {
    if (!captures) return;
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: join(captures, chosen + '-' + name + '-' + label + '.png'),
      animations: 'disabled',
      fullPage: true,
    });
  };

  beforeEach(async () => {
    complaints.length = 0;
    requested.length = 0;
    page = await browser.newPage({ viewport: { width, height } });
    page.on('pageerror', (error) => complaints.push(error.message));
    page.on('console', (message) => {
      if (message.text().includes('svelte.dev/e/')) complaints.push(message.text());
    });
    page.on('request', (req) => requested.push(req.url()));
  });

  afterEach(async (context) => {
    if (context.task.result?.state === 'fail' && !page.isClosed()) {
      console.error(
        context.task.name,
        (await page.locator('body').innerText()).slice(0, 1200),
        complaints,
        requested.filter((url) => url.includes('/engine/'))
      );
      await capture('failure-' + context.task.id);
    }

    await page?.close();
    expect(complaints).toEqual([]);
    expect(requested.filter((url) => url.startsWith('http') && !url.startsWith(address))).toEqual(
      []
    );
  });

  const engine = () => requested.filter((url) => /postgres\.wasm|shop\.tar/u.test(url));

  it('shows all 4 story cards with real C-line receipts at 0 MB and fits across viewports', async () => {
    await go();
    await fits();
    await capture('home');
    expect(await page.locator('h1').innerText()).toBe(brand);
    expect(await page.locator('.hero-copy p').innerText()).toBe(tagline);
    expect(await page.locator('.card').count()).toBe(4);
    await shows(page.locator('.stories'), /plancache\.c:1212/u);
    await shows(page.locator('.stories'), /pathnode\.c:199/u);
    await shows(page.locator('.stories'), /tuplesort\.c:1139/u);
    await shows(page.locator('.stories'), /costsize\.c:3432/u);
    expect(requested.filter((url) => /\/(?:engine|recordings|atlas)\//u.test(url))).toEqual([]);

    const widths = name === 'desktop' ? [1280, 1024, 900] : [414, 375, 320];

    for (const w of widths) {
      await page.setViewportSize({ width: w, height: name === 'phone' ? 667 : 800 });
      await fits();
    }
  });

  it('loads The 6th run instantly, opens C Tracer at plancache.c:1212 without WASM, and runs live', async () => {
    await go('sixth');
    await fits();
    await capture('sixth');
    await shows(page.locator('main'), /1,098 pages/u);
    await shows(page.locator('.code-receipt').first(), /num_custom_plans < 5/u);
    expect(engine()).toEqual([]);

    await page
      .locator('.code-receipt')
      .first()
      .getByRole('link', { name: /Open in C Tracer/u })
      .click();
    await currentLine(1212);
    expect(engine()).toEqual([]);
    await fits();
    await capture('trace-sixth');

    if (name === 'phone') {
      await page.getByRole('tab', { name: 'Splits' }).click();
    } else {
      await press('Splits');
    }

    await shows(page.locator('.differences'), /choose_custom_plan/u);

    await page.locator('.back-story').click();
    await page
      .locator('h1')
      .filter({ hasText: /6th run/u })
      .waitFor(patience);
    await press('Try force_custom_plan');
    await shows(page.locator('.fix-banner'), /2 pages/u);
    expect(engine().length).toBeGreaterThan(0);
  });

  it('runs LIMIT 33 vs 34, tests LIMIT 1 and ORDER BY id DESC, and opens Tracer at line 199', async () => {
    await go('limit');
    await fits();
    await shows(page.locator('.orders'), /98,592 checked/u);
    await shows(page.locator('.orders'), /1,441 checked/u);
    await press('Run LIMIT 1');
    await shows(page.locator('.live-note'), /98,560 orders checked/u);
    await press('Try ORDER BY id DESC');
    await shows(page.locator('.live-note.good'), /33 orders checked/u);
    await page
      .locator('.code-receipt')
      .first()
      .getByRole('link', { name: /Open in C Tracer/u })
      .click();
    await currentLine(199);
    await fits();
  });

  it('highlights repeated customer IDs on Pagination and removes them with a tie-breaker', async () => {
    await go('pagination');
    await fits();
    await shows(page.locator('.pages'), /12 people/u);
    await page.locator('.id-cell.dup').first().click();
    expect(await page.locator('.id-cell.selected').count()).toBe(2);
    await press('Add , id tie-breaker');
    await shows(page.locator('.pages'), /20 unique people/u);
    expect(await page.locator('.id-cell.dup').count()).toBe(0);
    await page
      .locator('.code-receipt')
      .first()
      .getByRole('link', { name: /Open in C Tracer/u })
      .click();
    await currentLine(1139);
    await fits();
  });

  it('shows Already true immediately, fixes it with CREATE STATISTICS, and traces line 3432', async () => {
    await go('already');
    await fits();
    await shows(page.locator('.compare'), /673,147/u);
    await shows(page.locator('.code-receipt').first(), /outer_path_rows > 1/u);
    await press('Fix with CREATE STATISTICS');
    await shows(page.locator('.exp-banner'), /2 scans/u);
    await page
      .locator('.code-receipt')
      .first()
      .getByRole('link', { name: /Open in C Tracer/u })
      .click();
    await currentLine(3432);
    await fits();
  });

  it('supports Compare presets and persistent Scratchpad tables across navigation in /trace', async () => {
    await go('trace?preset=lookup');

    if (name === 'phone') {
      await page.getByRole('tab', { name: 'C Trace' }).click();
    }

    await currentLine(2023);
    expect(engine()).toEqual([]);
    await fits();

    await press('Scratchpad');
    const draft = page.locator('.editor textarea');
    await draft.fill(
      "CREATE TABLE notes (id int PRIMARY KEY, title text); INSERT INTO notes VALUES (1, 'kept'); SELECT * FROM notes;"
    );
    await press('Run SQL');
    await shows(page.locator('.output'), /kept/u);

    await page.getByRole('link', { name: 'How it works' }).click();
    await page
      .locator('h1')
      .filter({ hasText: /inside Postgres/u })
      .waitFor(patience);
    await page.getByRole('link', { name: 'Trace SQL' }).click();
    await press('Scratchpad');
    await draft.fill('SELECT title FROM notes;');
    await press('Run SQL');
    await shows(page.locator('.output'), /kept/u);

    await press('Start empty');
    await page.getByRole('dialog').getByRole('button', { name: 'Start empty' }).click();
    await page.getByRole('button', { name: /0 tables/u }).waitFor(patience);
    await fits();
  });

  it('keeps highlighted text legible and opens EXPLAIN from How it works', async () => {
    await go('how-it-works#source');
    await fits();

    const article = page
      .locator('#source p')
      .filter({ hasText: 'We give each recording point a number' });

    await article.scrollIntoViewIfNeeded();

    const colors = await article.evaluate((el) => {
      const selection = window.getSelection();
      selection?.selectAllChildren(el);
      const style = getComputedStyle(el, '::selection');

      return [style.color, style.backgroundColor];
    });

    if (chosen === 'chrome') {
      expect(colors[0]).toBe('rgb(4, 16, 13)');
      expect(colors[1]).toMatch(/^rgba?\(146, 237, 206/u);
    }

    await page.locator('#planner summary').click();
    await press('Open EXPLAIN in SQL Tracer');
    await page.locator('.tracer-app').waitFor(patience);
    await press('Run SQL');
    await shows(page.locator('.output'), /Rows Removed by Filter: 98559/u);
  });
});
