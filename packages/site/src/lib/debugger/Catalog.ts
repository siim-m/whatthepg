import * as Schema from 'effect/Schema';
import type { Lab } from '#lib/data/Lab.svelte.ts';
import { tables } from '#lib/playground/Shop.ts';
import { rows } from '#lib/run/Run.ts';
import type { Session } from '#lib/run/Session.ts';

export interface Relation {
  readonly schema: string;
  readonly name: string;
  readonly kind: string;
  readonly columns: readonly {
    readonly name: string;
    readonly type: string;
    readonly key: string;
  }[];
  readonly indexes: readonly string[];
}

export const initialCatalog: readonly Relation[] = tables.map((table) => ({
  schema: 'public',
  name: table.name,
  kind: 'Table',
  columns: table.columns.map((c) => ({ name: c.name, type: c.type, key: c.index ?? '' })),
  indexes: [],
}));

const decodeColumns = Schema.decodeSync(
  Schema.fromJsonString(
    Schema.Array(
      Schema.Struct({
        name: Schema.String,
        type: Schema.String,
        key: Schema.String,
      })
    )
  )
);

const decodeIndexes = Schema.decodeSync(Schema.fromJsonString(Schema.Array(Schema.String)));

const sql = `SELECT n.nspname, c.relname, c.relkind,
  COALESCE((SELECT json_agg(json_build_object(
    'name', a.attname, 'type', pg_catalog.format_type(a.atttypid, a.atttypmod),
    'key', COALESCE((SELECT CASE WHEN i.indisprimary THEN 'primary key' ELSE 'index' END
      FROM pg_catalog.pg_index i WHERE i.indrelid = c.oid AND a.attnum = ANY(i.indkey)
      ORDER BY i.indisprimary DESC LIMIT 1), '')
  ) ORDER BY a.attnum) FROM pg_catalog.pg_attribute a
     WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped),'[]'),
  COALESCE((SELECT json_agg(pg_catalog.pg_get_indexdef(i.indexrelid) ORDER BY i.indexrelid)
     FROM pg_catalog.pg_index i WHERE i.indrelid=c.oid),'[]')
FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
WHERE c.relkind IN ('r','p','v','m','f')
 AND (n.nspname !~ '^pg_' OR n.oid=pg_my_temp_schema())
 AND n.nspname <> 'information_schema'
ORDER BY n.nspname,c.relname`;

export const catalog = async (
  lab: Pick<Lab, 'run'>,
  session: Session
): Promise<readonly Relation[]> => {
  const result = await lab.run(session, sql, { isRecorded: false });

  if (result.reply.error) throw new Error(result.reply.error.message);

  return rows(result).map(([schema, name, kind, columns, indexes]) => ({
    schema: schema ?? '',
    name: name ?? '',
    kind: kind === 'v' || kind === 'm' ? 'View' : 'Table',
    columns: decodeColumns(columns ?? '[]'),
    indexes: decodeIndexes(indexes ?? '[]'),
  }));
};

const quote = (name: string) => '"' + name.replaceAll('"', '""') + '"';

export const selectFrom = (table: Relation) =>
  'SELECT * FROM ' + quote(table.schema) + '.' + quote(table.name) + '\nLIMIT 20;';
