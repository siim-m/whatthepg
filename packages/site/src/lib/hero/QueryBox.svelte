<!-- @component Where the reader writes a query, and runs it or stops it. -->
<script lang="ts">
  interface Props {
    sql: string;
    readonly canRun: boolean;
    /** Whether there is something to stop. */
    readonly isRunning: boolean;
    readonly onRun: () => void;
    readonly onStop: () => void;
  }

  let { sql = $bindable(), canRun, isRunning, onRun, onStop }: Props = $props();

  const patience = 500;

  let isSlow = $state(false);

  $effect(() => {
    if (!isRunning) return undefined;

    const timer = setTimeout(() => (isSlow = true), patience);

    return () => {
      clearTimeout(timer);
      isSlow = false;
    };
  });

  // WARNING: browsers without `field-sizing` keep a textarea at one row, whatever is in it.
  const fitText = (box: HTMLTextAreaElement) => {
    if (CSS.supports('field-sizing', 'content')) return;

    $effect(() => {
      const isEmpty = sql === '';
      const borders = box.offsetHeight - box.clientHeight;

      box.style.height = 'auto';
      box.style.height = isEmpty ? '' : `${box.scrollHeight + borders}px`;
    });
  };

  const runOnEnter = (press: KeyboardEvent & { currentTarget: HTMLTextAreaElement }): void => {
    if (press.key !== 'Enter' || press.shiftKey || press.isComposing) return;

    press.preventDefault();

    if (!press.repeat) press.currentTarget.form?.requestSubmit();
  };
</script>

<form
  class="flex max-w-[46rem] gap-2"
  onsubmit={(event) => {
    event.preventDefault();

    // WARNING: iOS leaves its keyboard up when a button is pressed, over the map and the answer.
    if (matchMedia('(pointer: coarse)').matches && document.activeElement instanceof HTMLElement)
      document.activeElement.blur();

    if (canRun) onRun();
  }}
>
  <textarea
    {@attach fitText}
    class="rounded-control border-ink bg-paper field-sizing-content max-h-[40svh] min-h-12 min-w-0 grow resize-none border-2 px-4 pt-2.5 pb-2 font-mono leading-6 sm:text-[0.9375rem]"
    aria-label="SQL to run"
    rows="1"
    spellcheck="false"
    autocapitalize="off"
    autocomplete="off"
    bind:value={sql}
    onkeydown={runOnEnter}
  ></textarea>
  <button
    type={isSlow ? 'button' : 'submit'}
    class="rounded-control border-ink bg-ink text-paper enabled:hover:bg-muted disabled:border-quiet disabled:bg-ground disabled:text-dim min-h-12 w-20 shrink-0 border-2 pt-0.5 text-[1.0625rem] font-bold disabled:cursor-default"
    disabled={isRunning ? !isSlow : !canRun}
    onclick={(event) => {
      if (!isSlow) return;

      // WARNING: by the end of this click the button is one that submits again.
      event.preventDefault();
      onStop();
    }}
  >
    {isSlow ? 'Stop' : 'Run'}
  </button>
</form>
