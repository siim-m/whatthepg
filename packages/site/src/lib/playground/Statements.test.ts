import { describe, expect, it } from 'vitest';
import * as Statements from './Statements.ts';

describe('split', () => {
  it('splits at semicolons and drops empty statements', () => {
    expect(Statements.split('SELECT 1; ;\nSELECT 2;')).toEqual(['SELECT 1', 'SELECT 2']);
  });

  it('leaves semicolons alone inside strings, names, comments and function bodies', () => {
    const statements = [
      "SELECT 'a;b', 'it''s; fine'",
      'SELECT ";" FROM t -- not; here\n',
      'SELECT /* nor; here */ 1',
      'DO $body$ BEGIN PERFORM 1; END $body$',
    ];

    expect(Statements.split(statements.join(';'))).toEqual(
      statements.map((statement) => statement.trim())
    );
  });
});

describe('isRepeatable', () => {
  it('accepts queries that only read', () => {
    expect(Statements.isRepeatable(' select 1')).toBe(true);
    expect(Statements.isRepeatable("SELECT 'delete this' AS note")).toBe(true);
  });

  it('refuses anything that writes, also from inside a WITH', () => {
    expect(Statements.isRepeatable('UPDATE t SET a = 1')).toBe(false);
    expect(
      Statements.isRepeatable('WITH gone AS (DELETE FROM t RETURNING *) SELECT * FROM gone')
    ).toBe(false);
  });
});
