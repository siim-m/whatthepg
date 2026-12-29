import * as NodeRuntime from '@effect/platform-node/NodeRuntime';
import * as NodeServices from '@effect/platform-node/NodeServices';
import { reportFailure, run } from '@whatthepg/engine/build/Run';
import * as Config from 'effect/Config';
import * as Effect from 'effect/Effect';
import * as FileSystem from 'effect/FileSystem';
import * as Schema from 'effect/Schema';
import { Artifacts, mergedPull, Pulls, Runs, testedRun } from './Tested.ts';

const git = (...words: ReadonlyArray<string>) =>
  run(['git', ...words]).pipe(Effect.map((output) => output.trim()));

const ask = <S extends Schema.Top & { readonly DecodingServices: never }>(
  answer: S,
  path: string
) =>
  run(['gh', 'api', path]).pipe(Effect.flatMap(Schema.decodeEffect(Schema.fromJsonString(answer))));

interface Finding {
  readonly run?: number;
  readonly reason: string;
}

const findTestedRun = Effect.gen(function* () {
  const repository = yield* Config.String('GITHUB_REPOSITORY');
  const commit = yield* Config.String('GITHUB_SHA');
  const before = yield* Config.String('BEFORE');

  const steps = yield* git('diff', '--name-only', '--no-renames', before, commit, '--', '.github');

  if (steps !== '') return { reason: 'This merge changes the CI steps.' } satisfies Finding;

  const pull = mergedPull(yield* ask(Pulls, `repos/${repository}/commits/${commit}/pulls`), commit);

  if (pull === undefined)
    return { reason: 'This commit is not a merged pull request.' } satisfies Finding;

  const head = pull.head.sha;
  const tree = yield* git('rev-parse', `${commit}^{tree}`);

  const id = testedRun(
    head,
    yield* ask(Artifacts, `repos/${repository}/actions/artifacts?name=site-${tree}&per_page=100`),
    yield* ask(
      Runs,
      `repos/${repository}/actions/workflows/ci.yml/runs?event=pull_request&status=success&head_sha=${head}`
    )
  );

  return id === undefined
    ? ({
        reason: `#${pull.number} has no passing run for exactly this code. Main may have moved on since.`,
      } satisfies Finding)
    : ({ run: id, reason: `#${pull.number} tested exactly this code.` } satisfies Finding);
});

const report = Effect.fnUntraced(function* ({ run: id, reason }: Finding) {
  const files = yield* FileSystem.FileSystem;
  const plan = id === undefined ? 'Running every check before the deploy.' : 'Deploying its site.';

  yield* files.writeFileString(yield* Config.String('GITHUB_OUTPUT'), `run=${id ?? ''}\n`, {
    flag: 'a',
  });
  yield* files.writeFileString(yield* Config.String('GITHUB_STEP_SUMMARY'), `${reason} ${plan}\n`, {
    flag: 'a',
  });
  yield* Effect.log(`${reason} ${plan}`);
});

findTestedRun.pipe(
  Effect.flatMap(report),
  reportFailure,
  Effect.provide(NodeServices.layer),
  NodeRuntime.runMain
);
