/** What a query sent back, read from Postgres' wire protocol. */
export interface Reply {
  readonly results: ReadonlyArray<ResultSet>;
  readonly error: Notice | undefined;
  readonly notices: ReadonlyArray<Notice>;
}

export interface ResultSet {
  readonly columns: ReadonlyArray<{ readonly name: string; readonly type: number }>;
  /** The first rows, as many as were asked for. */
  readonly rows: ReadonlyArray<ReadonlyArray<string | null>>;
  /** What `COPY ... TO STDOUT` sent, a line each, as many as were asked for. */
  readonly copied: ReadonlyArray<string>;
  /** How many rows or lines there were in all. */
  readonly rowCount: number;
  /** Such as `SELECT 1` or `CREATE INDEX`. */
  readonly tag: string;
}

export interface Notice {
  readonly severity: string;
  readonly code: string;
  readonly message: string;
  readonly detail: string | undefined;
  readonly hint: string | undefined;
  /** Where in the query, counted in characters from 1. */
  readonly position: number | undefined;
  /** The C file, line and function that raised it. */
  readonly file: string;
  readonly line: string;
  readonly routine: string;
}

const decoder = new TextDecoder();

const readNotice = (body: Uint8Array): Notice => {
  const fields = new Map(
    decoder
      .decode(body)
      .split('\0')
      .filter((field) => field !== '')
      .map((field) => [field.slice(0, 1), field.slice(1)])
  );

  const position = fields.get('P');

  return {
    severity: fields.get('V') ?? fields.get('S') ?? 'ERROR',
    code: fields.get('C') ?? '',
    message: fields.get('M') ?? '',
    detail: fields.get('D'),
    hint: fields.get('H'),
    position: position === undefined ? undefined : Number(position),
    file: fields.get('F') ?? '',
    line: fields.get('L') ?? '',
    routine: fields.get('R') ?? '',
  };
};

const columnTrailerLength = 18;

const readColumns = (body: Uint8Array): ResultSet['columns'] => {
  const view = new DataView(body.buffer, body.byteOffset, body.byteLength);
  let offset = 2;

  return Array.from({ length: view.getUint16(0) }, () => {
    const end = body.indexOf(0, offset);
    const name = decoder.decode(body.subarray(offset, end));
    const type = view.getUint32(end + 7);

    offset = end + 1 + columnTrailerLength;

    return { name, type };
  });
};

const readCell = (body: Uint8Array, start: number, end: number, maxBytes: number): string =>
  end - start <= maxBytes
    ? decoder.decode(body.subarray(start, end))
    : `${decoder.decode(body.subarray(start, start + maxBytes))}…`;

const readRow = (body: Uint8Array, maxCellBytes: number): ReadonlyArray<string | null> => {
  const view = new DataView(body.buffer, body.byteOffset, body.byteLength);
  let offset = 2;

  return Array.from({ length: view.getUint16(0) }, () => {
    const length = view.getInt32(offset);
    const start = offset + 4;

    if (length < 0) {
      offset = start;

      return null;
    }

    offset = start + length;

    return readCell(body, start, offset, maxCellBytes);
  });
};

export interface Limits {
  readonly rows: number;
  /** Longer values are cut here, and end in `…`. */
  readonly cellBytes: number;
}

const unlimited: Limits = { rows: Number.POSITIVE_INFINITY, cellBytes: Number.POSITIVE_INFINITY };

export const read = (bytes: Uint8Array, limits: Limits = unlimited): Reply => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const results: Array<ResultSet> = [];
  const notices: Array<Notice> = [];
  let error: Notice | undefined;
  let columns: ResultSet['columns'] = [];
  let rows: Array<ReadonlyArray<string | null>> = [];
  let copied: Array<string> = [];
  let rowCount = 0;

  for (let offset = 0; offset < bytes.length;) {
    const type = String.fromCharCode(bytes[offset] ?? 0);
    const length = view.getUint32(offset + 1);
    const body = bytes.subarray(offset + 5, offset + 1 + length);

    offset += 1 + length;

    switch (type) {
      case 'T':
        columns = readColumns(body);
        break;
      case 'D':
        rowCount += 1;

        if (rows.length < limits.rows) rows.push(readRow(body, limits.cellBytes));

        break;
      case 'd':
        rowCount += 1;

        if (copied.length < limits.rows) {
          copied.push(readCell(body, 0, body.length, limits.cellBytes).replace(/\n$/u, ''));
        }

        break;
      case 'C':
        results.push({
          columns,
          rows,
          copied,
          rowCount,
          tag: decoder.decode(body.subarray(0, -1)),
        });
        columns = [];
        rows = [];
        copied = [];
        rowCount = 0;
        break;
      case 'E':
        error = readNotice(body);
        break;
      case 'N':
        notices.push(readNotice(body));
        break;
      default:
        break;
    }
  }

  return { results, error, notices };
};

/** Whether a query failed, without reading what else it sent back. */
export const errorOf = (bytes: Uint8Array): Notice | undefined => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  for (let offset = 0; offset < bytes.length;) {
    const length = view.getUint32(offset + 1);

    if (bytes[offset] === 'E'.charCodeAt(0)) {
      return readNotice(bytes.subarray(offset + 5, offset + 1 + length));
    }

    offset += 1 + length;
  }

  return undefined;
};
