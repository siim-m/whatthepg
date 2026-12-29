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
          '.topbar .inner,.hero,.grid,.card,.launchpad,.panel-box,.controls-inner,.mobile-tabs,.legend,.source .steps'
        ),
      ]
        .filter((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1)
        .map((el) => el.getAttribute('class') ?? el.tagName);

      if (body.scrollWidth > innerWidth + 1) clipped.push('document');

      return clipped;
    });

    expect(overflow).toEqual([]);

    if (name === 'phone') {
      const tiny = await page.evaluate(() =>
        [...document.querySelectorAll('input:not([type="range"]), textarea, select')]
          .filter((el) => {
            const style = getComputedStyle(el);

            return style.display !== 'none' && parseFloat(style.fontSize) < 16;
          })
          .map((el) => el.tagName + ':' + getComputedStyle(el).fontSize)
      );

      expect(tiny).toEqual([]);
    }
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
    expect(await page.getByRole('link', { name: /Write your own SQL/u }).count()).toBe(0);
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

  it('loads The 6th run at 0 MB, inspects bars, opens C Tracer at line 1212, and checks Splits', async () => {
    await go('sixth');
    await fits();
    await capture('sixth');
    await shows(page.locator('main'), /1,098 pages/u);
    await shows(page.locator('.code-receipt').first(), /num_custom_plans < 5/u);
    await page.getByRole('button', { name: /Run 1/u }).click();
    await shows(page.locator('.detail-strip'), /0 < 5/u);
    expect(engine()).toEqual([]);

    await page
      .locator('.code-receipt')
      .first()
      .getByRole('link', { name: /Open in SQL Tracer/u })
      .click();
    await currentLine(1212);
    await shows(page.locator('.callout'), /Consider a reusable plan/u);
    expect(engine()).toEqual([]);
    await fits();
    await capture('trace-sixth');

    if (name === 'phone') {
      await page.getByRole('tab', { name: 'SQL & Results' }).click();
    }

    await press('Splits');
    await shows(page.locator('.differences'), /choose_custom_plan/u);

    await page.locator('.back-story').click();
    await page
      .locator('h1')
      .filter({ hasText: /6th run/u })
      .waitFor(patience);
  });

  it('opens LIMIT 33 vs 34 in C Tracer directly at the highlighted 94.7626 > 94.7366 decision', async () => {
    await go('limit');
    await fits();
    await capture('limit');
    await shows(page.locator('.orders'), /98,592 checked/u);
    await shows(page.locator('.orders'), /1,441 checked/u);

    await page
      .locator('.code-receipt')
      .first()
      .getByRole('link', { name: /Open in SQL Tracer/u })
      .click();
    await currentLine(199);
    await shows(page.locator('.stop.current'), /Compare the costs/u);
    await shows(page.locator('.callout'), /94\.7626 > 94\.7366 is true/u);
    await shows(page.locator('.callout'), /91\.9841 > 94\.4463 is false/u);
    expect(await page.getByRole('button', { name: /^Play$/u }).count()).toBe(0);

    if (name === 'desktop') {
      expect(await page.locator('.editor-shell textarea').count()).toBe(2);
      const lineBox = await page.locator('.line.current[data-line="199"]').boundingBox();
      expect(lineBox).not.toBeNull();
      expect((lineBox?.y ?? 9999) + (lineBox?.height ?? 0)).toBeLessThanOrEqual(height);
    }

    await fits();
    await capture('trace-limit');

    await page.getByRole('button', { name: 'Next highlight', exact: true }).click();
    await shows(page.locator('.stop.current'), /Time to the first row/u);
    await page.getByRole('button', { name: 'Previous highlight', exact: true }).click();
    await shows(page.locator('.stop.current'), /Compare the costs/u);
  });

  it('highlights repeated customer IDs on Pagination and opens Tracer at the 21st row highlight', async () => {
    await go('pagination');
    await fits();
    await shows(page.locator('.pages'), /12 people/u);
    await page.locator('.id-cell.dup').first().click();
    expect(await page.locator('.id-cell.selected').count()).toBe(2);
    await page
      .locator('.code-receipt')
      .first()
      .getByRole('link', { name: /Open in SQL Tracer/u })
      .click();
    await currentLine(1139);
    await shows(page.locator('.stop.current'), /Check the 21st row/u);
    await shows(page.locator('.callout'), /21 > 40 is false/u);
    await fits();
  });

  it('shows Already true immediately and traces line 3432 on its Highlight stop', async () => {
    await go('already');
    await fits();
    await shows(page.locator('.compare'), /673,147/u);
    await shows(page.locator('.code-receipt').first(), /outer_path_rows > 1/u);
    await page
      .locator('.code-receipt')
      .first()
      .getByRole('link', { name: /Open in SQL Tracer/u })
      .click();
    await currentLine(3432);
    await shows(page.locator('.stop.current'), /Expect 119 rows or 1/u);
    await shows(page.locator('.callout'), /1 > 1 is false/u);
    await fits();
  });

  it('defaults /trace to LIMIT 33 vs 34, edits inline as Custom SQL, and opens scrollable Tables sidebar', async () => {
    await go('trace');

    if (name === 'phone') {
      await page.getByRole('tab', { name: 'C Trace' }).click();
    }

    await currentLine(199);
    expect(engine()).toEqual([]);
    expect(await page.getByRole('button', { name: 'Copy link' }).count()).toBe(0);
    expect(
      await page.locator('.preset-picker option', { hasText: 'Custom comparison' }).count()
    ).toBe(0);
    expect(await page.locator('.tables-rail').count()).toBe(0);
    await fits();

    if (name === 'phone') {
      await page.getByRole('tab', { name: 'SQL & Results' }).click();
    }

    const firstBox = page.locator('.editor-shell textarea').first();
    await firstBox.fill('SELECT 1;');
    await firstBox.focus();
    await firstBox.evaluate((el) => {
      if (el instanceof HTMLTextAreaElement) el.setSelectionRange(0, 0);
    });
    await page.keyboard.press('Tab');
    expect(await firstBox.inputValue()).toBe('  SELECT 1;');
    await page.keyboard.press('Shift+Tab');
    expect(await firstBox.inputValue()).toBe('SELECT 1;');
    expect(await page.locator('.preset-picker select').inputValue()).toBe('__custom');
    await page.locator('.preset-picker select').selectOption('limit');
    expect(await page.locator('.preset-picker select').inputValue()).toBe('limit');
    expect(await firstBox.inputValue()).toContain('LIMIT 33');

    await page.getByRole('button', { name: '2 tables', exact: true }).click();

    const scrollBox =
      name === 'desktop' ? page.locator('.tables-rail .rail-body') : page.locator('.modal-scroll');

    await scrollBox.waitFor(patience);
    const overflowY = await scrollBox.evaluate((el) => getComputedStyle(el).overflowY);
    expect(['auto', 'scroll']).toContain(overflowY);
    await fits();
    await capture('trace-tables');

    await page.getByRole('button', { name: 'Create your own tables' }).click();
    await page.getByRole('button', { name: '0 tables', exact: true }).waitFor(patience);
    expect(await page.locator('.editor-shell textarea').inputValue()).toContain(
      'CREATE TABLE notes'
    );

    await press('Load sample tables');
    expect(await page.locator('dialog[open]').count()).toBe(0);
    await page.getByRole('button', { name: '2 tables', exact: true }).waitFor(patience);

    if (name === 'desktop') {
      await page.getByRole('button', { name: 'Close tables sidebar' }).click();
      expect(await page.locator('.tables-rail').count()).toBe(0);
    }

    await go('trace?preset=bigint');
    await shows(page.locator('.trace-empty'), /Max bigint \+ 1/u);
    expect(await page.getByRole('button', { name: 'Run both', exact: true }).count()).toBe(1);
    expect(await page.locator('.output .matrix').count()).toBe(0);
    await fits();
    await capture('trace-bigint');
  });

  it('keeps Single query mode free of Compare/A/B UI and preserves tables across navigation', async () => {
    await go('trace?preset=lookup');

    if (name === 'phone') {
      await page.getByRole('tab', { name: 'C Trace' }).click();
    }

    await currentLine(2023);
    expect(engine()).toEqual([]);
    await fits();

    await press('Single query');
    expect(await page.locator('.output').getByRole('button', { name: 'Compare' }).count()).toBe(0);
    expect(await page.locator('.editor-shell textarea').count()).toBe(1);
    expect(await page.getByRole('button', { name: 'Reset', exact: true }).count()).toBe(0);

    const draft = page.locator('.editor-shell textarea');
    await draft.fill(
      "CREATE TABLE notes (id int PRIMARY KEY, title text); INSERT INTO notes VALUES (1, 'kept'); SELECT * FROM notes;"
    );
    await press('Run SQL');
    await shows(page.locator('.output'), /kept/u);
    await shows(page.locator('.single-stats'), /C calls/u);
    expect(
      await page
        .locator('.output')
        .getByText(/Query A|Query B/u)
        .count()
    ).toBe(0);
    await capture('trace-single');

    await page.getByRole('link', { name: 'How it works' }).click();
    await page
      .locator('h1')
      .filter({ hasText: /inside Postgres/u })
      .waitFor(patience);
    await page.getByRole('link', { name: 'SQL Tracer', exact: true }).click();
    await press('Single query');
    await draft.fill('SELECT * FROM orders ORDER BY total DESC LIMIT 10;');

    const tracker = await page.evaluateHandle(() => {
      const bar = document.querySelector('.controls-bar');
      const card = document.querySelector('.query-card');
      const startBarH = bar?.getBoundingClientRect().height ?? 0;
      const startCardY = card?.getBoundingClientRect().y ?? 0;
      const state = { maxBarDiff: 0, maxCardDiff: 0, sawBusy: false };

      const sample = () => {
        const bh = bar?.getBoundingClientRect().height ?? 0;
        const cy = card?.getBoundingClientRect().y ?? 0;
        state.maxBarDiff = Math.max(state.maxBarDiff, Math.abs(bh - startBarH));
        state.maxCardDiff = Math.max(state.maxCardDiff, Math.abs(cy - startCardY));

        if (bar?.querySelector('.stop-btn')) state.sawBusy = true;
      };

      const mo = new MutationObserver(sample);

      if (bar) mo.observe(bar, { childList: true, subtree: true, attributes: true });

      return {
        stop() {
          sample();
          mo.disconnect();

          return state;
        },
      };
    });

    await press('Run SQL');
    await shows(page.locator('.single-stats'), /100,000 rows checked/u);
    const shift = await tracker.evaluate((t) => t.stop());
    await tracker.dispose();
    expect(shift).toMatchObject({ maxBarDiff: 0, maxCardDiff: 0, sawBusy: true });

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
    await capture('how-it-works');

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

    await press('Open EXPLAIN in SQL Tracer');
    await page.locator('.tracer-app').waitFor(patience);
    await press('Run SQL');
    await shows(page.locator('.output'), /Rows Removed by Filter: 98559/u);
  });
});
