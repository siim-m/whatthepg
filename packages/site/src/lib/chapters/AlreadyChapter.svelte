<script lang="ts">
  import Chapter from '#lib/figures/Chapter.svelte';
  import DecidingLine from '#lib/figures/DecidingLine.svelte';
  import * as Format from '#lib/figures/Format.ts';
  import Prose from '#lib/figures/Prose.svelte';
  import Recorded from '#lib/figures/Recorded.svelte';
  import AlreadyFigure from './AlreadyFigure.svelte';
  import type * as AlreadyTrue from './AlreadyTrue.ts';

  const { facts }: { readonly facts: AlreadyTrue.Facts } = $props();

  const at = (signUps: number, hasCondition: boolean): AlreadyTrue.Measured | undefined =>
    facts.measured.find(
      (candidate) => candidate.signUps === signUps && candidate.hasCondition === hasCondition
    );

  const without = $derived(at(0, false));
  const withCondition = $derived(at(0, true));

  const cured = $derived(
    facts.measured.find(({ hasCondition, expected }) => hasCondition && expected > 1)
  );

  const share = $derived((without?.actual ?? 0) / facts.users);

  const timesSlower = $derived(
    Math.round((withCondition?.milliseconds ?? 0) / (without?.milliseconds ?? 1) / 10) * 10
  );

  const looks = $derived((withCondition?.scans ?? 0) - 1);
  const readInEachLook = $derived(((withCondition?.usersRead ?? 0) - facts.users) / looks);

  const labels = ['City', 'City and country'] as const;
</script>

<Chapter
  id="already"
  title="A condition that was already true"
>
  <Prose>
    <p>
      This finds people in Reykjavik who share a name. Someone adds
      <code>AND a.country = 'Iceland'</code> to be on the safe side. Every user in Reykjavik is in
      Iceland, so the answer stays the same. The query becomes about
      {Format.count(timesSlower)} times slower.
    </p>
  </Prose>
  <div class="column-wide"><AlreadyFigure {facts} /></div>
  <Prose>
    <p>
      Postgres knows that {(share * 100).toFixed(2)}% of users live in Reykjavik and that
      {(share * 100).toFixed(2)}% live in Iceland. It keeps those facts for each column on its own,
      and doesn’t know they are the same people. To get the share of users who match both, it
      multiplies.
    </p>
  </Prose>
  <Recorded
    name="already"
    height={{ phone: 31, tablet: 25, desktop: 25 }}
  >
    {#snippet children(pair)}
      <div class="column-wide">
        <DecidingLine
          {pair}
          functionName="clauselist_selectivity_ext"
          line={255}
          before={9}
          after={5}
          {labels}
        />
      </div>
    {/snippet}
  </Recorded>
  <Prose>
    <p>
      Of {Format.count(facts.users)} users that makes {(share * share * facts.users).toFixed(1)},
      which gets rounded to one. For one person the best plan is simple: find them, then look for a
      namesake among everyone with a higher id. Doing that again for a second person costs extra,
      but this line sees no second person to charge for.
    </p>
  </Prose>
  <Recorded
    name="already"
    height={{ phone: 32, tablet: 25, desktop: 25 }}
  >
    {#snippet children(pair)}
      <div class="column-wide">
        <DecidingLine
          {pair}
          functionName="initial_cost_nestloop"
          line={3432}
          before={6}
          after={7}
          {labels}
        />
      </div>
    {/snippet}
  </Recorded>
  <Prose>
    <p>
      Then {Format.count(withCondition?.actual ?? 0)} people turn up instead of one. Postgres looks
      for a namesake {Format.count(looks)} times, and reads {Format.count(readInEachLook)} users
      each time on average. With the scan that found the people, that makes
      {Format.count(withCondition?.scans ?? 0)} scans of the table.
    </p>
    <p>
      Now add people to Reykjavik above. Postgres wouldn’t take notice of so few by itself, so the
      figure runs <code>ANALYZE</code> after each. With
      {Format.plural(cured?.signUps ?? 0, 'sign-up', 'sign-ups')} the estimate rounds to two, the
      repeats get a price, and the query is fast again with more data than before.
    </p>
    <p>
      The proper fix is to tell Postgres that the columns belong together, with
      <code>CREATE STATISTICS users_place ON city, country FROM users</code>, and to run
      <code>ANALYZE users</code> so that it collects them. It then expects
      {Format.count(facts.withStatistics.expected)} people, and the query takes
      {Format.duration(facts.withStatistics.milliseconds)} here in place of
      {Format.duration(withCondition?.milliseconds ?? 0)}.
    </p>
  </Prose>
</Chapter>
