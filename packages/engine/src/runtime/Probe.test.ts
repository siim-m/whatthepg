import { existsSync } from 'node:fs';
import type * as Atlas from '@whatthepg/trace/Atlas';
import * as Probe from '@whatthepg/trace/Probe';
import * as Trace from '@whatthepg/trace/Trace';
import { beforeAll, describe, expect, it } from 'vitest';
import { outputRoot } from '../build/Paths.ts';
import * as NodeServer from './NodeServer.ts';
import type { Postgres } from './Postgres.ts';

describe.skipIf(!existsSync(`${outputRoot}/postgres.wasm`))('the paths of a plan', () => {
  let atlas: Atlas.Atlas;
  let server: Postgres;

  beforeAll(async () => {
    ({ atlas } = NodeServer.openAtlas());
    server = await NodeServer.boot();
  });

  const pathsOf = (sql: string): ReadonlyArray<Probe.PathOffer> => {
    const { words, counts } = server.run(sql, { recorded: true });

    return Probe.paths(atlas, Trace.decode(atlas, words, counts));
  };

  it('name the tables of their own query, and not those of a subquery inside it', () => {
    const paths = pathsOf(`SELECT * FROM users u JOIN (
      SELECT o.user_id, count(*) FROM orders o JOIN users x ON x.id = o.user_id GROUP BY 1 OFFSET 0
    ) c ON c.user_id = u.id`);

    const joins = paths.filter(({ join }) => join !== undefined);

    expect(new Set(joins.map(({ target }) => target))).toEqual(
      new Set(['o, x', 'u, c', 'UPPERREL_FINAL'])
    );
    expect(paths.find(({ target, needs }) => target === 'x' && needs.length > 0)?.needs).toEqual([
      'o',
    ]);
  });

  it('leave out the number that a join itself has', () => {
    const targets = pathsOf(
      'SELECT * FROM users u LEFT JOIN orders o ON o.user_id = u.id WHERE u.id < 9'
    ).map(({ target }) => target);

    expect(new Set(targets)).toEqual(new Set(['u', 'o', 'u, o', 'UPPERREL_FINAL']));
  });

  it('tell rows that were grouped before the join from those that were not', () => {
    const paths = pathsOf(
      'SELECT status, count(*) FROM orders, users WHERE users.id = orders.user_id GROUP BY status'
    ).filter(({ target }) => target === 'orders');

    expect(new Set(paths.map(({ isGrouped, node }) => `${node} ${isGrouped}`))).toEqual(
      new Set(['T_SeqScan false', 'T_IndexScan false', 'T_BitmapHeapScan false', 'T_Agg true'])
    );
  });

  it('have one winner for each target, which nothing pushed out', () => {
    const winners = pathsOf(
      'SELECT * FROM users u JOIN orders o ON o.user_id = u.id ORDER BY o.total LIMIT 10'
    ).filter(({ isCheapest }) => isCheapest);

    expect(new Set(winners.map(({ target }) => target)).size).toBe(winners.length);
    expect(winners.length).toBeGreaterThan(3);
    expect(winners.every(({ rejected, replacedBy }) => !rejected && replacedBy === undefined)).toBe(
      true
    );
  });
});
