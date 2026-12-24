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

<button
  type="button"
  class={[
    'min-h-11 rounded-control border-2 border-ink px-4.5 pt-0.5 text-[1.0625rem] leading-tight font-bold transition-colors',
    isPrimary || isPressed === true
      ? 'bg-ink text-paper enabled:hover:bg-muted'
      : 'bg-paper text-ink enabled:hover:bg-ground',
    'disabled:cursor-default disabled:border-faint disabled:bg-paper disabled:text-faint',
  ]}
  aria-pressed={isPressed}
  disabled={isDisabled}
  onclick={onPress}
>
  {@render children()}
</button>
