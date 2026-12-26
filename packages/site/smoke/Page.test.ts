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
const captures = process.env['WYQ_SCREENSHOTS'];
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
          '.topline,.preview,.player,.plate,.stage,.choices,.preview .snippet,.words,.legend,.source .steps,.results,.plate-head,.question,.preview .pick,.lines,.trace,.inspect-view,.depth > .toolbar,.preview .math'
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

  it('keeps highlighted text legible in the explanation, source and SQL editor', async () => {
    await go('how-it-works#source');

    const article = page
      .locator('#source p')
      .filter({ hasText: 'We give each recording point a number' });

    const code = page.locator('#decision .lit code');

    const selection = async (target: Locator, label: string) => {
      await target.scrollIntoViewIfNeeded();

      const colors = await target.evaluate((el) => {
        const selection = window.getSelection();
        selection?.selectAllChildren(el);
        const style = getComputedStyle(el, '::selection');

        return [style.color, style.backgroundColor];
      });

      if (chosen === 'chrome') {
        expect(colors[0]).toBe('rgb(4, 16, 13)');
        expect(colors[1]).toMatch(/^rgba?\(146, 237, 206/u);
      }

      if (captures)
        await target.screenshot({
          path: join(captures, chosen + '-' + name + '-' + label + '.png'),
        });
    };

    await selection(article, 'selection');
    await selection(code, 'code-selection');
    await go('sql');
    const draft = page.getByLabel('SQL query', { exact: true });
    await draft.selectText();
    expect(
      await draft.evaluate(
        (el) => el instanceof HTMLTextAreaElement && el.selectionEnd === el.value.length
      )
    ).toBe(true);

    if (captures)
      await page
        .locator('.editor')
        .screenshot({ path: join(captures, chosen + '-' + name + '-editor.png') });
  });

  it('plays real saved comparisons immediately and opens the same event in the source', async () => {
    await go();
    await fits();
    await capture('home');
    expect(await page.locator('h1').innerText()).toBe(brand);
    expect(await page.locator('.intro > p').first().textContent()).toBe(tagline);
    await shows(page.locator('.preview'), /94\.7626/u);
    expect(await page.locator('.truth').innerText()).toContain('true');
    await page.getByRole('button', { name: /LIMIT 33.*98,592/u }).click(patience);
    expect(await page.locator('.truth').innerText()).toContain('false');
    await press('Watch the code');
    await press('Pause');
    await press('Next comparison');
    await shows(page.locator('.preview'), /93\.5112/u);
    await press('Previous comparison');
    await page.getByRole('button', { name: /LIMIT 34.*1,441/u }).click(patience);
    await press('Next comparison');
    await press('Next comparison');
    await shows(page.locator('.preview'), /93\.7986/u);
    expect(requested.filter((url) => /\/(?:engine|recordings|atlas)\//u.test(url))).toEqual([]);
    await press('Step through code');
    await currentLine(97);
    await shows(page.locator('.desk-heading'), /Saved recording/u);
    await fits();
    await capture('source');
    expect(engine()).toEqual([]);
    await press('Next line');
    await currentLine(98);
    await press('Previous line');
    await currentLine(97);
    await press('Expand source');
    await press('Play function');
    await currentLine(98);
    await press('Shrink source');
    await press('Back');
    await shows(page.locator('.preview'), /93\.7986/u);
    expect(engine()).toEqual([]);
  });

  it('runs both queries from the home page and can return from the player without rerunning them', async () => {
    await go();
    await press('Run both queries');
    await shows(page.locator('.tracks'), /98,592 orders checked/u);
    await shows(page.locator('.tracks'), /1,441 orders checked/u);
    expect(engine().length).toBeGreaterThan(0);
    const before = await page.locator('.tracks').innerText();
    await fits();
    await capture('outcome');
    await press('Watch the code');
    await currentLine(199);
    await press('Pause');
    await shows(page.locator('.desk-heading'), /Recorded in this tab/u);
    await press('Next highlight');
    await currentLine(203);
    await press('Next highlight');
    await currentLine(97);
    await press('LIMIT 33');
    await page.locator('.line.current').first().waitFor(patience);
    await press('Plan');
    await shows(page.locator('.tree'), /98,559|98559/u);
    await press('Back');
    await page.locator('.tracks').waitFor(patience);
    expect(await page.locator('.tracks').innerText()).toBe(before);
    await press('Back');
    await page.locator('.preview').waitFor(patience);
    await fits();
  });

  it('keeps the walkthrough live, distinguishes the estimate and reverses the search', async () => {
    await go('limit');
    expect(await page.locator('.stage .choices button').count()).toBe(1);
    await capture('limit');
    await press('Compare 33 and 34');
    await shows(page.locator('.tracks'), /1,441 orders checked/u);
    await page.locator('.stage .big-action').click();
    await shows(page.locator('.words'), /98,559/u);
    await fits();
    await capture('orders');
    await press('Why start with old orders?');
    await shows(page.locator('.words'), /1,323/u);
    await shows(page.locator('.words'), /2,494/u);
    await press('See the C code');
    await press('Inspect line 97');
    await currentLine(97);
    await press('Back');
    await press('Try the other direction');
    await press('Run newest first');
    await shows(page.locator('.checks'), /^33 checked$/u);
    await fits();
    await press('Try another LIMIT');
    await press('Run LIMIT 1');
    await shows(page.locator('.feedback'), /98,560/u);
    await press('Watch the code');
    await currentLine(199);
    await press('Back');
    await fits();
  });

  it('offers the recording only after the engine fails, then measures here on retry', async () => {
    await page.context().route('**/engine/sizes.json*', (route) => route.fulfill({ json: {} }));
    await go('limit');
    expect(await button('Use the recorded example').count()).toBe(0);
    await press('Compare 33 and 34');
    await page
      .getByRole('alert')
      .filter({ hasText: /Postgres/u })
      .waitFor(patience);
    await press('Use the recorded example');
    await shows(page.locator('.words'), /Saved example/u);
    await shows(page.locator('.tracks'), /98,592 orders checked/u);
    await page.context().unroute('**/engine/sizes.json*');
    await press('Measure here');
    await shows(page.locator('.plate-head'), /Time in this browser/u);
    expect(await page.locator('.words .origin').count()).toBe(0);
  });

  it('plays a write without repeating it and resets only this tab’s editable database', async () => {
    await go('sql');
    const query = page.getByLabel('SQL query', { exact: true });
    await query.fill('CREATE TABLE sample (n int); INSERT INTO sample VALUES (7) RETURNING n;');
    await press('Run SQL');
    await shows(page.locator('.results'), /statement 2 of 2/u);
    await press('Watch the code');
    await page.locator('.line.current').first().waitFor(patience);
    await press('Back');
    await query.fill('SELECT count(*) AS kept FROM sample;');
    await press('Run SQL');
    await shows(page.locator('.results'), /Run 2/u);
    expect(await page.locator('.results td').innerText()).toBe('1');
    await press('Start empty');
    await press('Cancel');
    expect(await page.locator('.entry').count()).toBe(2);
    await press('Start empty');
    await page.getByRole('dialog').getByRole('button', { name: 'Start empty' }).click();
    await button('0 tables').waitFor(patience);
    expect(await page.locator('.entry').count()).toBe(0);
    await press('Run SQL');
    await shows(page.locator('.results'), /Hello/u);
    await fits();
  });

  it('keeps the query and replay controls on screen as the viewport changes', async () => {
    await go();
    const widths = name === 'desktop' ? [1280, 1110, 1024, 925, 900, 768] : [414, 375, 360, 320];

    for (const viewportWidth of widths) {
      await page.setViewportSize({ width: viewportWidth, height: name === 'phone' ? 667 : 800 });
      await fits();

      if (viewportWidth === 320 || viewportWidth === 925) await capture('home-' + viewportWidth);
    }

    await press('Next comparison');
    await fits();
    await press('Next comparison');
    await fits();

    if (name === 'phone') {
      await press('View SQL');
      await shows(page.getByRole('dialog'), /LIMIT 33/u);
      await shows(page.getByRole('dialog'), /LIMIT 34/u);
      await press('Close');
    }

    await press('Step through code');
    await currentLine(97);
    await fits();
    await press('Back');
    await go('how-it-works');
    await fits();
    await go('sql');
    await fits();
  });

  it('lets a reader change the ID and see the two real types without learning playback modes', async () => {
    await go('lookup');
    await page.getByLabel('Order ID').fill('88');
    await press('Compare both lookups');
    await shows(page.locator('.tracks'), /100,000 orders checked/u);
    await shows(page.locator('.words'), /#88/u);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await press('Watch the code');
    await currentLine(2023);
    await button('Play').waitFor(patience);
    await shows(page.locator('.description'), /23 != 1700 is true/u);
    await fits();
    await press('Back');
    await press('Why the difference?');
    await shows(page.locator('.searches'), /88\.0/u);
    await press('See the C code');
    await shows(page.locator('.checks'), /23 != 23 is false/u);
    await fits();
  });

  it('finds the repeated customer IDs, shows the sort and tries a deterministic order', async () => {
    await go('pagination');
    await press('Get both pages');
    await shows(page.locator('.words'), /12 people/u);
    await page.locator('.lists button.repeat').first().click();
    expect(await page.locator('.lists .selected').count()).toBe(2);
    await fits();
    await capture('pages');
    await press('Watch the code');
    await currentLine(1139);
    await press('Back');
    await press('How do I fix it?');
    await press('Run with a tie-breaker');
    await shows(page.locator('.words'), /20 people/u);
    expect(await page.locator('.lists button.repeat').count()).toBe(0);
    await fits();
  });

  it('explains the graphs and lets the reader verify the scan using EXPLAIN', async () => {
    await go('how-it-works#recording');
    await fits();
    await press('Read SQL');
    await shows(page.locator('.readout'), /Postgres reads/u);
    await press('Plan');
    await page.locator('.readout a').click();
    await press('Go to line 98');
    await shows(page.locator('.answer'), /returned/u);
    await page.locator('#planner summary').click();
    await press('Open EXPLAIN in Your SQL');
    await press('Run SQL');
    await shows(page.locator('.results'), /Rows Removed by Filter: 98559/u);
    await fits();
  });

  it('keeps the editor database and live run history across examples and the explanation', async () => {
    await go('sql');
    const query = page.getByLabel('SQL query', { exact: true });
    const run = page.getByRole('button', { name: 'Run SQL', exact: true });
    const results = page.locator('.results');

    const draft = [
      'CREATE TABLE notes (id int PRIMARY KEY, message text);',
      "INSERT INTO notes VALUES (1, 'kept this');",
      'SELECT * FROM notes;',
    ].join('\n');

    await query.fill(draft);
    expect(await query.inputValue()).toBe(draft);
    await run.click();
    await shows(results, /Showing statement 3 of 3/u);
    await page.getByRole('link', { name: 'Examples', exact: true }).click();
    await page.getByRole('link', { name: /Can asking for one more row/u }).click();
    await page.getByRole('button', { name: 'Compare 33 and 34' }).click();
    await shows(page.locator('.tracks'), /98,592 orders checked/u);
    await page.getByRole('button', { name: 'Your SQL', exact: true }).click();
    expect(await query.inputValue()).toBe(draft);

    await query.fill('SELECT * FROM notes;');
    await run.click();
    await shows(results, /Run 2/u);
    await shows(results, /kept this/u);
    const compare = page.getByRole('combobox', { name: 'Compare with' });
    await compare.selectOption('1');
    await page.getByRole('link', { name: 'How it works' }).click();
    await page.getByRole('button', { name: 'Go to line 98' }).click();
    await shows(page.locator('#decision'), /Saved event [\d,]+/u);
    await page.goBack();
    expect(await compare.inputValue()).toBe('1');
    await query.fill('SELECT count(*) FROM notes;');
    await run.click();
    await shows(results, /Run 3/u);
    await shows(page.locator('.comparison'), /Run 3 compared with Run 1/u);
  });
});
