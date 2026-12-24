<!-- @component Copies a link to both queries, or leaves it in the address bar if the browser won't let a page copy. -->
<script lang="ts">
  import Button from '#lib/controls/Button.svelte';
  import * as AddressBar from './AddressBar.ts';
  import * as Shared from './Shared.ts';
  import type { Queries } from './Trial.ts';

  const { queries }: { readonly queries: Queries } = $props();

  let isCopied = $state(false);
  let uncopied = $state.raw<Queries>();

  const isInAddressBar = $derived(uncopied?.a === queries.a && uncopied.b === queries.b);

  const copy = async (): Promise<void> => {
    const { a, b } = queries;

    try {
      await navigator.clipboard.writeText(new URL(Shared.toHash({ a, b }), location.href).href);
      isCopied = true;
      setTimeout(() => (isCopied = false), 1600);
    } catch {
      uncopied = { a, b };
    }

    await AddressBar.write({ a, b });
  };
</script>

<Button onPress={() => void copy()}>
  <span class="grid *:col-start-1 *:row-start-1">
    <span class={[isCopied && 'invisible']}>Copy link</span>
    <span class={[!isCopied && 'invisible']}>Copied</span>
  </span>
</Button>
{#if isInAddressBar}
  <p
    class="text-label text-muted"
    role="status"
  >
    The link is in the address bar.
  </p>
{/if}
