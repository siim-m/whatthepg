import type { Atlas } from '@wyq/trace/Atlas';
import type { Result } from '#lib/debugger/Execution.ts';
import type { Pair } from '#lib/debugger/Experiments.ts';
import { budget, openRun, remember, type RecordOfRun } from './History.ts';

export class Notebook {
  readonly custom: boolean;
  records = $state.raw<readonly RecordOfRun[]>([]);
  baseline = $state<number>();
  current = $state<number>();
  selected = $derived(this.records.find((r) => r.id === this.current));
  reference = $derived(this.records.find((r) => r.id === this.baseline && r.id !== this.current));
  next = $derived((this.records[0]?.id ?? 0) + 1);
  #atlas: Atlas | undefined;

  constructor(custom: boolean) {
    this.custom = custom;
  }

  readonly append = (atlas: Atlas, result: Result) => {
    this.#atlas = atlas;
    const record = remember(result, this.next, this.custom);
    this.records = budget([record, ...this.records], this.baseline);
    this.current = record.id;

    return record;
  };
  readonly compare = (atlas: Atlas, pair: Pair<Result>) => {
    this.append(atlas, pair[0]);
    this.append(atlas, pair[1]);
  };

  readonly open = (record: RecordOfRun) => {
    if (!this.#atlas) return undefined;

    return openRun(this.#atlas, record, record.id === this.baseline ? 0 : 1);
  };
  readonly clear = () => {
    this.records = [];
    this.baseline = undefined;
    this.current = undefined;
  };
}
