import { describe, expect, it } from 'vitest';
import { mergedPull, testedRun } from './Tested.ts';

const artifact = (id: number, head_sha: string, expired = false) => ({
  expired,
  workflow_run: { id, head_sha },
});

const passed = (...runs: ReadonlyArray<readonly [id: number, head_sha: string]>) => ({
  workflow_runs: runs.map(([id, head_sha]) => ({ id, head_sha })),
});

describe('the run whose site or engine is used again', () => {
  it('is the one that passed for the merged pull request', () => {
    expect(testedRun('ours', { artifacts: [artifact(1, 'ours')] }, passed([1, 'ours']))).toBe(1);
  });

  it('is never one for another pull request that claims to have tested the same code', () => {
    const artifacts = [artifact(2, 'theirs'), artifact(1, 'ours')];

    expect(testedRun('ours', { artifacts }, passed([2, 'theirs'], [1, 'ours']))).toBe(1);
    expect(
      testedRun('ours', { artifacts: [artifact(2, 'theirs')] }, passed([2, 'theirs']))
    ).toBeUndefined();
  });

  it('is missing if it failed, expired, or tested other code', () => {
    expect(testedRun('ours', { artifacts: [artifact(1, 'ours')] }, passed())).toBeUndefined();
    expect(
      testedRun('ours', { artifacts: [artifact(1, 'ours', true)] }, passed([1, 'ours']))
    ).toBeUndefined();
    expect(testedRun('ours', { artifacts: [] }, passed([1, 'ours']))).toBeUndefined();
  });
});

describe('the pull request a commit came from', () => {
  const pull = (number: number, merged_at: string | null, merge_commit_sha: string) => ({
    number,
    merged_at,
    merge_commit_sha,
    head: { sha: `head-${number}` },
  });

  it('is the one merged as that commit, not an open one that contains it', () => {
    const pulls = [pull(1, null, 'commit'), pull(2, 'today', 'other'), pull(3, 'today', 'commit')];

    expect(mergedPull(pulls, 'commit')?.number).toBe(3);
    expect(mergedPull(pulls, 'pushed')).toBeUndefined();
  });
});
