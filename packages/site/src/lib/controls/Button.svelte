<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    readonly isPrimary?: boolean;
    readonly isPressed?: boolean | undefined;
    readonly isDisabled?: boolean;
    readonly onPress: () => void;
    readonly children: Snippet;
  }

  const { isPrimary = false, isPressed, isDisabled = false, onPress, children }: Props = $props();
</script>

<!-- WARNING: a button with `disabled` loses the keyboard's focus, and with it the place on the page. -->
<button
  type="button"
  class={[
    'min-h-11 rounded-control border-2 px-4.5 max-[24rem]:px-2.5 pt-0.5 text-[1.0625rem] leading-tight font-bold transition-colors',
    isDisabled
      ? 'cursor-default border-faint bg-paper text-faint'
      : isPrimary || isPressed === true
        ? 'border-ink bg-ink text-paper hover:bg-muted'
        : 'border-ink bg-paper text-ink hover:bg-ground',
  ]}
  aria-pressed={isPressed}
  aria-disabled={isDisabled}
  onclick={() => {
    if (!isDisabled) onPress();
  }}
>
  {@render children()}
</button>
