import * as Schema from 'effect/Schema';

export const Pulls = Schema.Array(
  Schema.Struct({
    number: Schema.Int,
    merged_at: Schema.NullOr(Schema.String),
    merge_commit_sha: Schema.NullOr(Schema.String),
    head: Schema.Struct({ sha: Schema.String }),
  })
);

export const Artifacts = Schema.Struct({
  artifacts: Schema.Array(
    Schema.Struct({
      expired: Schema.Boolean,
      workflow_run: Schema.NullOr(Schema.Struct({ id: Schema.Int, head_sha: Schema.String })),
    })
  ),
});

export const Runs = Schema.Struct({
  workflow_runs: Schema.Array(Schema.Struct({ id: Schema.Int, head_sha: Schema.String })),
});

export const mergedPull = (
  pulls: typeof Pulls.Type,
  commit: string
): (typeof Pulls.Type)[number] | undefined =>
  pulls.find(
    ({ merged_at, merge_commit_sha }) => merged_at !== null && merge_commit_sha === commit
  );

// WARNING: any pull request can name its artifact after any code, so only a run for the merged one's own commit counts.
export const testedRun = (
  head: string,
  { artifacts }: typeof Artifacts.Type,
  { workflow_runs: passed }: typeof Runs.Type
): number | undefined =>
  artifacts.find(
    ({ expired, workflow_run: run }) =>
      !expired &&
      run?.head_sha === head &&
      passed.some(({ id, head_sha }) => id === run.id && head_sha === head)
  )?.workflow_run?.id;
