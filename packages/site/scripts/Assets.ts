import { cpSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const engine = new URL('../../engine/dist/', import.meta.url);
const target = new URL('../static/', import.meta.url);

const copy = (from: string, to: string): void => {
  cpSync(new URL(from, engine), new URL(to, target), { recursive: true });
};

for (const folder of ['engine/', 'atlas/']) {
  rmSync(new URL(folder, target), { recursive: true, force: true });
  mkdirSync(new URL(folder, target), { recursive: true });
}

copy('atlas/', 'atlas/');

copy('shop.tar.gz', 'engine/shop.tar.gz');

for (const report of ['check.json', 'replay.json']) copy(report, `engine/${report}`);

writeFileSync(
  new URL('engine/postgres.wasm.gz', target),
  gzipSync(readFileSync(new URL('postgres.wasm', engine)), { level: 9 })
);

const sizeOf = (file: string): number => statSync(new URL(file, target)).size;

writeFileSync(
  new URL('engine/sizes.json', target),
  JSON.stringify({ code: sizeOf('engine/postgres.wasm.gz'), shop: sizeOf('engine/shop.tar.gz') })
);
