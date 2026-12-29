import { createContext } from 'svelte';
import type { Lab } from '#lib/data/Lab.svelte.ts';
import type { Pair, PresetKey, Side } from '#lib/tracer/Experiments.ts';
import { Tracer } from '#lib/tracer/Tracer.svelte.ts';

export interface TraceHandoff {
  readonly preset: PresetKey;
  readonly side?: Side;
  readonly at?: string;
  readonly fromStory?: { readonly slug: string; readonly title: string };
  readonly sql?: Pair<string>;
}

/** Shared tab state so Single query edits and tables survive navigation to /trace. */
export class AppState {
  readonly lab: Lab;
  readonly tracer: Tracer;
  handoff = $state.raw<TraceHandoff>();

  constructor(lab: Lab) {
    this.lab = lab;
    this.tracer = new Tracer(lab);
  }

  readonly prepareTrace = (handoff: TraceHandoff) => {
    this.handoff = handoff;
  };

  readonly takeHandoff = () => {
    const next = this.handoff;
    this.handoff = undefined;

    return next;
  };
}

export const [getAppState, setAppState] = createContext<AppState>();
