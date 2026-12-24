import { expect, it } from 'vitest';
import type { EngineState } from '#lib/data/Lab.svelte.ts';
import { Follower } from './Follower.ts';

const setUp = (engine: EngineState) => {
  const log: Array<string> = [];

  const lab = {
    engine,
    reset: async (): Promise<void> => {
      log.push('reset');
    },
  };

  const follower = new Follower(lab, { name: 'test', setup: [] });

  const catchUp = async (): Promise<void> => {
    log.push('catch up');
  };

  const step = (name: string): Promise<void> =>
    follower.step(catchUp, async () => {
      log.push(name);
    });

  const stepThatFails = (): Promise<void> =>
    follower.step(catchUp, () => Promise.reject(new Error('Stopped')));

  return { log, lab, follower, step, stepThatFails };
};

it('catches up before the first step only', async () => {
  const { log, step } = setUp({ _tag: 'Ready' });

  await step('one');
  await step('two');

  expect(log).toEqual(['reset', 'catch up', 'one', 'two']);
});

it('leaves the steps to the recording until Postgres has arrived', () => {
  const { lab, follower } = setUp({ _tag: 'Downloading', received: 0, total: 1 });

  expect(follower.canStep()).toBe(false);

  lab.engine = { _tag: 'Ready' };

  expect(follower.canStep()).toBe(true);
});

it('goes on with a server that is coming back after a stop', async () => {
  const { log, lab, follower, step } = setUp({ _tag: 'Ready' });

  await step('one');
  lab.engine = { _tag: 'Downloading', received: 0, total: 1 };

  expect(follower.canStep()).toBe(true);

  await step('two');

  expect(log).toEqual(['reset', 'catch up', 'one', 'two']);
});

it('starts over after a step that failed or that came from the recording', async () => {
  const { log, lab, follower, step, stepThatFails } = setUp({ _tag: 'Ready' });

  await step('one');
  await expect(stepThatFails()).rejects.toThrow('Stopped');
  await step('two');
  follower.leave();
  await step('three');

  expect(log).toEqual([
    'reset',
    'catch up',
    'one',
    'reset',
    'catch up',
    'two',
    'reset',
    'catch up',
    'three',
  ]);

  await expect(stepThatFails()).rejects.toThrow('Stopped');
  lab.engine = { _tag: 'Downloading', received: 0, total: 1 };

  expect(follower.canStep()).toBe(false);
});
