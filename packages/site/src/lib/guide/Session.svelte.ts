import type * as Atlas from '@whatthepg/trace/Atlas';
import { createContext } from 'svelte';
import type { Lab } from '#lib/data/Lab.svelte.ts';
import { Desk } from '#lib/debugger/Desk.svelte.ts';
import type { Result } from '#lib/debugger/Execution.ts';
import type { Pair, PresetKey, Side } from '#lib/debugger/Experiments.ts';

export interface TraceHandoff {
  readonly preset: PresetKey;
  readonly side?: Side;
  readonly at?: string;
  readonly fromStory?: { readonly slug: string; readonly title: string };
  readonly results?: Pair<Result>;
  readonly sql?: Pair<string>;
  readonly atlas?: Atlas.Atlas;
}

/** Shared tab state so live story runs and Scratchpad edits survive navigation to /trace. */
export class SiteSession {
  readonly lab: Lab;
  readonly desk: Desk;
  handoff = $state.raw<TraceHandoff>();

  constructor(lab: Lab) {
    this.lab = lab;
    this.desk = new Desk(lab);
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

export const [getSession, setSession] = createContext<SiteSession>();
