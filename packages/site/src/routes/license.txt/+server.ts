import { readFileSync } from 'node:fs';

export const prerender = true;

export const GET = () =>
  new Response(readFileSync('../../LICENSE', 'utf8'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
