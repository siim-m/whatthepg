import * as NodeRuntime from '@effect/platform-node/NodeRuntime';
import * as NodeServices from '@effect/platform-node/NodeServices';
import * as Effect from 'effect/Effect';
import * as FileSystem from 'effect/FileSystem';
import * as Schema from 'effect/Schema';
import { dist } from '../build/Paths.ts';
import { reportFailure, step } from '../build/Run.ts';
import * as Native from './Native.ts';
import { Replay, Sessions, sessionsFile } from './Statements.ts';

// WARNING: pointers take 8 bytes in this build and 4 in the browser's, so its hash tables are larger.
const withoutMemory = (plan = ''): string => plan.replaceAll(/"Peak Memory Usage": \d+/gu, '');

/** SYNC: EXPLAIN (SUMMARY) sends its time as a DataRow of one column, whose lengths change with the digits. */
const planningTime = /D[^]{10}Planning Time: [\d.]+ ms/gu;

const withoutTimes = (reply: Uint8Array = new Uint8Array()): string =>
  Buffer.from(reply).toString('latin1').replaceAll(planningTime, '');

const replay = Effect.gen(function* () {
  const files = yield* FileSystem.FileSystem;

  const sessions = yield* files
    .readFileString(sessionsFile)
    .pipe(Effect.flatMap(Schema.decodeEffect(Schema.fromJsonString(Sessions))));

  const total = { statements: 0, sameReplies: 0, plans: 0, samePlans: 0 };

  for (const { name, statements } of sessions) {
    const answers = yield* step(
      `Replayed ${name}, ${statements.length} statements`,
      Native.serve(statements)
    );

    for (const [index, { sql, reply, plans }] of statements.entries()) {
      const answer = answers[index];

      total.statements += 1;

      if (withoutTimes(reply) === withoutTimes(answer?.reply)) total.sameReplies += 1;
      else yield* Effect.logWarning(`Another reply to ${sql}`);

      if (answer?.plans.length !== plans.length) {
        return yield* Effect.die(`Another number of plans for ${sql}`);
      }

      for (const [at, plan] of plans.entries()) {
        total.plans += 1;

        if (withoutMemory(plan) === withoutMemory(answer.plans[at])) total.samePlans += 1;
        else yield* Effect.logWarning(`Another plan for ${sql}: ${plan} ${answer.plans[at]}`);
      }
    }
  }

  yield* Effect.log(
    `${total.sameReplies} of ${total.statements} statements got the same reply, and ${total.samePlans} of ${total.plans} plans are the same`
  );

  if (total.sameReplies < total.statements || total.samePlans < total.plans) {
    return yield* Effect.die('The server that GCC built gave other answers than the browser build');
  }

  yield* files.writeFileString(
    `${dist}/replay.json`,
    yield* Schema.encodeEffect(Schema.fromJsonString(Replay))(total)
  );
});

Native.prepare.pipe(
  Effect.andThen(replay),
  reportFailure,
  Effect.provide(NodeServices.layer),
  NodeRuntime.runMain
);
