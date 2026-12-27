import * as Atlas from '@whatthepg/trace/Atlas';
import type { FunctionSource } from '#lib/data/AtlasFiles.ts';
import type { Lab } from '#lib/data/Lab.svelte.ts';
import * as Call from '#lib/journey/Call.ts';
import { directoryOf, type Entry } from './Directory.ts';
import type { Result } from './Execution.ts';
import type { Name } from './Experiments.ts';
import { general, tourOf, type Tour } from './Tour.ts';

export class Reel {
  readonly atlas: Atlas.Atlas;
  readonly result: Result;
  readonly lab: Lab;
  readonly scenario: Name;
  tour = $state.raw<Tour>({ stops: [], focus: 0 });
  ready = $state(false);
  event = $state(0);
  playing = $state<'highlights' | 'lines'>();
  list = $state<'highlights' | 'functions'>('highlights');
  speed = $state(1);
  manual = $state(false);
  missing = $state<number>();
  source = $state.raw<FunctionSource>();
  failed = $state(false);
  retry = $state(0);
  expanded = $state(false);
  #closed = false;

  constructor(lab: Lab, atlas: Atlas.Atlas, result: Result, scenario: Name) {
    this.lab = lab;
    this.atlas = atlas;
    this.result = result;
    this.scenario = scenario;
    $effect(() => {
      const index = this.id;
      const attempt = this.retry;

      if (!this.ready) return;
      let active = true;
      this.failed = false;
      void this.lab.functionSource(index).then(
        (source) => {
          if (active && attempt === this.retry) this.source = source;
        },
        () => {
          if (active) {
            this.playing = undefined;
            this.failed = true;
          }
        }
      );

      return () => {
        active = false;
      };
    });
    $effect(() => {
      const mode = this.playing;

      if (!mode || !this.call) return;
      const next = mode === 'highlights' ? this.nextStop : this.nextLine;

      if (next === undefined) {
        this.playing = undefined;

        return;
      }

      const timer = setTimeout(() => this.seek(next, mode), this.delay);

      return () => clearTimeout(timer);
    });
  }

  readonly load = (label: string, play = false) => {
    void tourOf(this.lab, this.atlas, this.result, this.scenario)
      .catch(() => general(this.atlas, this.result.run))
      .then((tour) => {
        if (this.#closed) return;
        this.tour = tour;

        const requested = tour.stops.find((s) => s.label === label);

        if (!this.manual) this.event = requested?.event ?? tour.stops[tour.focus]?.event ?? 0;
        this.ready = true;

        if (play && this.nextStop !== undefined && !document.hidden) this.playing = 'highlights';
      });

    return () => {
      this.#closed = true;
    };
  };

  get trace() {
    return this.result.run.trace;
  }
  get frames() {
    return this.trace.frames;
  }
  get stops() {
    return this.tour.stops;
  }
  get last() {
    return this.trace.eventCount - 1;
  }
  get delay() {
    if (this.playing === 'lines') return 2000 / this.speed;
    const stop = this.stop;

    const words = [stop?.title, stop?.text, stop?.detail]
      .filter(Boolean)
      .join(' ')
      .split(/\s+/u).length;

    const reading = Math.min(17000, Math.max(6500, words * 250 + 1500));

    return reading / this.speed;
  }
  frame = $derived(this.trace.frameOf[this.event] ?? 0);
  id = $derived(this.missing ?? this.frames.functionIndex[this.frame] ?? 0);
  name = $derived.by(() => Atlas.nameOf(this.atlas, this.id));
  path = $derived.by(() => Atlas.pathOf(this.atlas, this.id));
  file = $derived(this.path.split('/').at(-1));
  directory = $derived.by(() => directoryOf(this.atlas, this.trace));
  entry = $derived(this.directory.get(this.id));
  instances = $derived(this.entry?.frames ?? []);
  index = $derived(this.instances.indexOf(this.frame));
  parent = $derived(this.frames.parent[this.frame] ?? -1);
  stop = $derived(
    this.missing === undefined ? this.stops.find((s) => s.event === this.event) : undefined
  );
  number = $derived(this.stops.findLastIndex((s) => s.event <= this.event));
  nextStop = $derived(this.stops.find((s) => s.event > this.event)?.event);
  previousStop = $derived(this.stops.findLast((s) => s.event < this.event)?.event);

  loaded = $derived(this.source?.functionIndex === this.id ? this.source : undefined);
  call = $derived.by(() =>
    this.loaded && this.missing === undefined
      ? Call.read(this.atlas, this.trace, this.loaded, this.frame)
      : undefined
  );
  moment = $derived(this.call ? Call.momentAt(this.call, this.event) : undefined);
  value = $derived(
    this.stop?.value ??
      this.call?.notes.find((n) => n.event === this.event)?.text ??
      (this.event === this.call?.end ? this.call.returned : undefined)
  );
  exact = $derived(this.call?.steps.some((step) => step.event === this.event));
  steps = $derived.by(() => {
    const call = this.call;

    if (!call) return [];
    const notes = new Set(call.notes.map((n) => n.event));

    return call.steps.filter(
      (step, i, steps) =>
        step.line !== steps[i - 1]?.line || notes.has(step.event) || step.event === call.end
    );
  });
  nextLine = $derived(this.steps.find((step) => step.event > this.event)?.event);
  previousLine = $derived(this.steps.findLast((step) => step.event < this.event)?.event);

  readonly seek = (at: number | undefined, mode?: 'highlights' | 'lines') => {
    if (at === undefined) return;
    this.manual = true;
    this.missing = undefined;
    this.playing = mode;
    this.event = Math.max(0, Math.min(this.last, at));
  };

  readonly toggle = (mode: 'highlights' | 'lines') => {
    if (this.playing === mode) {
      this.playing = undefined;

      return;
    }

    const tour = mode === 'highlights';
    const positions = tour ? this.stops : this.steps;

    if (tour) this.list = 'highlights';
    const start = positions[0]?.event;

    const restart = this.event >= (positions.at(-1)?.event ?? 0);

    this.seek(restart ? start : this.event, mode);
  };

  readonly expand = (value: boolean) => {
    this.playing = undefined;
    this.expanded = value;
  };

  readonly enter = (frame: number | undefined) => {
    if (frame !== undefined) this.seek(this.frames.start[frame]);
  };

  readonly visit = (entry: Entry) => {
    this.playing = undefined;
    this.manual = true;

    if (entry.frames.length) this.enter(entry.frames[0]);
    else this.missing = entry.id;
  };
}
