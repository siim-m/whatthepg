import { fileURLToPath } from 'node:url';
import { type Browser, chromium, firefox, type Locator, type Page, webkit } from 'playwright';
import { preview, type PreviewServer } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const softwareGraphics = {
  channel: 'chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
};

const browsers = {
  chrome: () => chromium.launch(softwareGraphics),
  firefox: () => firefox.launch(),
  webkit: () => webkit.launch(),
};

const isBrowser = (name: string): name is keyof typeof browsers => name in browsers;

const chosen = process.env['BROWSER'] ?? 'chrome';

const patience = { timeout: 60_000 };

describe.each([
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'phone', width: 390, height: 844 },
])('the built page in $name size', ({ width, height }) => {
  let server: PreviewServer;
  let browser: Browser;
  let page: Page;
  const complaints: Array<string> = [];
  const requested: Array<string> = [];

  beforeAll(async () => {
    if (!isBrowser(chosen)) throw new Error(`No browser called ${chosen}`);

    server = await preview({
      root: fileURLToPath(new URL('..', import.meta.url)),
      preview: { port: 0 },
    });
    browser = await browsers[chosen]();
    page = await browser.newPage({ viewport: { width, height } });
    page.on('pageerror', (error) => complaints.push(error.message));
    page.on('request', (request) => requested.push(request.url()));
    await page.goto(new URL('/', server.resolvedUrls?.local[0]).href);
    await page
      .getByText(/^1 row: 42/u)
      .filter({ visible: true })
      .first()
      .waitFor(patience);
  });

  afterAll(async () => {
    await browser.close();
    await server.close();
  });

  const chapter = async (id: string): Promise<Locator> => {
    const section = page.locator(`#${id}`);

    await section.evaluate((element) => element.scrollIntoView({ behavior: 'instant' }));

    return section;
  };

  const scrollUntilVisible = (target: Locator): Promise<void> =>
    expect
      .poll(
        async () => {
          if (await target.isVisible()) return true;

          await page.mouse.wheel(0, height / 2);

          return false;
        },
        { ...patience, interval: 200 }
      )
      .toBe(true);

  const press = (section: Locator, name: string | RegExp): Promise<void> =>
    section.getByRole('button', { name }).first().click(patience);

  const slide = (section: Locator, value: number): Promise<void> =>
    section.getByRole('slider').first().fill(String(value));

  // WARNING: texts have line breaks in the source, and no-break spaces between numbers and their units.
  const shows = (section: Locator, text: RegExp): Promise<void> =>
    section
      .getByText(new RegExp(text.source.replaceAll(' ', String.raw`\s+`), 'u'))
      .first()
      .waitFor(patience);

  const measuredHere = /Measured just now, by the Postgres in this tab/u;

  it('leaves Postgres out of a visit that never asks it anything', async () => {
    const hasAskedForPostgres = (): boolean =>
      requested.some((address) => address.includes('postgres.wasm'));

    expect(hasAskedForPostgres()).toBe(false);
    await page.getByLabel('SQL to run').first().focus();
    await expect.poll(hasAskedForPostgres, patience).toBe(true);
  });

  it('says how to get out of a transaction that failed', async () => {
    const header = page.locator('header').first();

    for (const [sql, answer] of [
      ['BEGIN; SELECT 1/0', /division by zero/u],
      ['SELECT 1', /Run ROLLBACK to end the transaction/u],
      ['ROLLBACK', /ROLLBACK/u],
    ] as const) {
      await header.getByLabel('SQL to run').fill(sql);
      await press(header, 'Run');
      await shows(header, answer);
    }
  });

  it('runs a query in the hero', async () => {
    const header = page.locator('header').first();

    await header.getByLabel('SQL to run').fill('SELECT 6 * 7 AS answer');
    await press(header, 'Run');
    await shows(header, /1 row: 42$/u);
    await header.getByLabel('SQL to run').fill('SELEC 1');
    await press(header, 'Run');
    await shows(header, /syntax error/u);
  });

  it('starts over after a query that needs too much memory, and keeps the reader’s tables', async () => {
    const header = page.locator('header').first();

    const ask = async (sql: string, answer: RegExp): Promise<void> => {
      await header.getByLabel('SQL to run').fill(sql);
      await press(header, 'Run');
      await shows(header, answer);
    };

    await ask('CREATE TABLE kept AS SELECT 7 AS lucky', /SELECT 1$/u);
    await ask(
      "SELECT length(string_agg(repeat('x', 1000), '')) FROM generate_series(1, 400000)",
      /out of memory/u
    );
    await ask('SELECT lucky FROM kept', /1 row: 7$/u);
  });

  it('opens the code behind each fork of the decimal point', async () => {
    const section = await chapter('decimal');

    await shows(section, /42\.0: 23 != 1700 is true/u);

    if (width > 1024) await press(section, /ExecInitNode/u);
    else await press(section, 'Next');

    await expect.poll(() => section.getByText('42.0: 23 != 1700 is true').count()).toBe(0);
    await shows(section, /42\.0: /u);
  });

  it('steps through the lookup', async () => {
    const machine = page.getByRole('region', { name: 'Time machine' });

    await chapter('lookup');
    await scrollUntilVisible(machine);

    const counter = machine.getByText(/[\d,]+ of [\d,]+$/u).first();
    const before = await counter.innerText();

    await press(machine, 'Forward');
    await expect.poll(() => counter.innerText()).not.toBe(before);
  });

  it('plans and runs the LIMIT that is asked for', async () => {
    const section = await chapter('limit');

    await slide(section, 60);
    await shows(section, /Sorts the recent orders/u);
    await shows(section, measuredHere);
  });

  it('shows page 2 with people from page 1', async () => {
    const section = await chapter('pages');

    await press(section, 'Next');
    await shows(section, /2 pages, 20 rows, 12 different people/u);
    await shows(section, measuredHere);
  });

  it('gets slow at the sixth run', async () => {
    const section = await chapter('sixth');

    await shows(section, /0 < 5 is true/u);

    for (const counter of [
      /1 < 5 is true/u,
      /2 < 5/u,
      /3 < 5/u,
      /4 < 5 is true/u,
      /5 < 5 is false/u,
    ]) {
      await press(section, 'Run it again');
      await shows(section, counter);
    }

    await shows(section, measuredHere);
  });

  it('gets fast without the condition', async () => {
    const section = await chapter('already');

    await press(section, 'Remove the condition');
    await shows(section, /2 scans of the users table/u);
    await shows(section, measuredHere);
  });

  it('shrinks the table with one more letter', async () => {
    const section = await chapter('letters');

    await press(section, 'One more letter');
    await shows(section, /1,000 notes of 2,001 letters take 9 pages/u);
    await shows(section, measuredHere);
  });

  it('throws the old versions out', async () => {
    const section = await chapter('trash');

    await press(section, 'UPDATE');
    await shows(section, /19 updates so far/u);
    await shows(section, measuredHere);
  });

  it('breeds a plan for twelve tables', async () => {
    const section = await chapter('breeding');

    await slide(section, 12);
    await shows(section, /5,511 joins considered/u);
    await shows(section, measuredHere);
  });

  it('compares two queries in the playground', async () => {
    const section = await chapter('try');

    await section.getByLabel(/Query\s*A/u).fill('SELECT * FROM users WHERE id = 7');
    await section.getByLabel(/Query\s*B/u).fill("SELECT * FROM users WHERE id::text = '7'");
    await press(section, 'Run both');
    await press(section, 'Where they part');
    await shows(section, /The runs part [\d,]+ times/u);
    await press(section, 'Rows');
    await shows(section, /1 row/u);
  });

  it('never reaches past the edge of the screen', async () => {
    const wide = await page.evaluate(() => {
      const isClipped = (element: Element): boolean => {
        const holder = element.parentElement;

        if (holder === null || holder === document.body) return false;

        const isHolding =
          getComputedStyle(holder).overflowX !== 'visible' &&
          holder.getBoundingClientRect().right <= innerWidth + 1;

        return isHolding || isClipped(holder);
      };

      return [...document.querySelectorAll('main *')]
        .filter((element) => {
          const { right, width: room } = element.getBoundingClientRect();

          return room > 0 && right > innerWidth + 1 && !isClipped(element);
        })
        .map((element) => `${element.tagName} ${element.textContent.trim().slice(0, 60)}`);
    });

    expect(wide).toEqual([]);
  });

  it('raises no errors along the way', () => {
    expect(complaints).toEqual([]);
  });
});
