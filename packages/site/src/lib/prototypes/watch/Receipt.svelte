<script lang="ts">
  import { rowsRead } from '#lib/chapters/RowsRead.ts';
  import { count } from '#lib/figures/Format.ts';
  import type { Run } from '#lib/run/Run.ts';

  const { run }: { readonly run: Run } = $props();
  const result = $derived(run.reply.results[0]);
  const order = $derived(result?.rows[0]);
  const checked = $derived(rowsRead(run));
</script>

<div class="pile">
  <div class="back"></div>
  {#key run}
    <article aria-live="polite">
      <header>
        <svg
          viewBox="0 0 74 52"
          width="70"
          height="50"
          fill="none"
          stroke="currentColor"
          stroke-width="2.2"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path
            d="m9 12 23-10 26 10v26L35 50 9 38z"
            fill="#fffef8"
          />
          <path d="m9 12 26 11 23-11M35 23v27M19 8l26 11v9l3-3 3 1v-10L25 5" />
          <path
            d="m16 30 10 5m-10 0 7 3M5 24H1m4 6H2M63 16h10m-10 5h6"
            stroke-width="1.7"
            stroke-linecap="round"
          />
        </svg>
        <div><strong>Sample Shop</strong><small>ORDER RECEIPT</small></div>
      </header>
      <div class="details">
        <p><span>Order</span><strong>#{order?.[0]}</strong></p>
        <p><span>Customer</span><strong>#{order?.[1]}</strong></p>
        <p><span>Placed</span><strong>{order?.[4]?.slice(0, 16)}</strong></p>
        <p><span>Total</span><strong>{order?.[3]}</strong></p>
      </div>
      <div class="stamp">{order?.[2]}</div>
      <div class="bill">
        <p><span>Rows returned</span><strong>{result?.rowCount}</strong></p>
        <p class="checked"><span>Rows checked</span><strong>{count(checked)}</strong></p>
      </div>
      <div
        class="barcode"
        aria-hidden="true"
      ></div>
    </article>
  {/key}
</div>

<style>
  .pile {
    position: relative;
    width: min(83%, 370px);
    transform: rotate(5deg);
    filter: drop-shadow(3px 8px 10px #503b151a) drop-shadow(0 1px 2px #503b151f);
    container-type: inline-size;
  }
  .back,
  article {
    --shape:
      linear-gradient(135deg, transparent 4px, #000 4px) top left/9px 55% repeat-x,
      linear-gradient(-45deg, transparent 4px, #000 4px) bottom left/9px 55% repeat-x;
    mask: var(--shape);
    background-color: #fffef9;
    background-image: repeating-linear-gradient(5deg, #6e532503 0 1px, transparent 1px 4px);
  }
  .back {
    position: absolute;
    inset: 2% 2% -2% -2%;
    transform: rotate(-13deg);
    background-color: #d7e1fb;
    background-image: repeating-linear-gradient(0deg, #294d8c20 0 1px, transparent 1px 21px);
  }
  article {
    position: relative;
    padding: 8cqi 8.5cqi 7cqi;
    color: #242422;
    font: 480 4.35cqi/1.76 var(--font-mono);
    font-variant-numeric: tabular-nums;
  }
  header {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 3.3cqi;
  }
  header svg {
    width: 18cqi;
    height: 13cqi;
  }
  header strong {
    font:
      800 7cqi/1.1 'Helvetica Neue',
      Arial,
      sans-serif;
    letter-spacing: -0.06em;
    display: block;
  }
  header small {
    font-size: 3.05cqi;
    letter-spacing: 0.23em;
  }
  p {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
  }
  strong {
    font-weight: 620;
  }
  .details {
    margin-top: 5cqi;
    padding: 5.5cqi 0 6cqi;
    border-block: 1.6px dashed #898881;
  }
  .stamp {
    position: absolute;
    left: 32cqi;
    top: 37cqi;
    text-align: center;
    transform: rotate(-16deg);
    border: 0.75cqi double #286553;
    opacity: 0.89;
    color: #286553;
    padding: 0.2cqi 2cqi;
    font: bold 3.8cqi/1.3 var(--font-mono);
    letter-spacing: 0.09em;
    border-radius: 1cqi;
    text-transform: uppercase;
  }
  .bill {
    padding: 4cqi 0;
  }
  .checked {
    font-weight: 620;
    color: var(--tone);
    font-size: 4.7cqi;
    line-height: 1.32;
  }
  .checked strong {
    font-size: 7.6cqi;
    letter-spacing: -0.07em;
  }
  .barcode {
    width: 65%;
    height: 8cqi;
    margin: 1.8cqi auto 2cqi;
    background: repeating-linear-gradient(
      to right,
      #1b1b1b 0 1px,
      transparent 1px 3px,
      #222 3px 6px,
      transparent 6px 7px,
      #222 7px 8px,
      transparent 8px 11px,
      #222 11px 16px,
      transparent 16px 18px,
      #222 18px 20px,
      transparent 20px 21px,
      #222 21px 24px,
      transparent 24px 28px
    );
  }
  @media (prefers-reduced-motion: no-preference) {
    article {
      animation: issue 0.46s cubic-bezier(0.15, 0.64, 0.19, 1) both;
    }
    .stamp {
      animation: press 0.25s 0.3s ease-in both;
    }
  }
  @keyframes issue {
    from {
      transform: translate(-5%, -4%) rotate(-7deg);
      opacity: 0.2;
    }
    to {
      transform: none;
      opacity: 1;
    }
  }
  @keyframes press {
    from {
      opacity: 0;
      transform: rotate(-12deg) scale(1.7);
    }
    to {
      opacity: 0.89;
      transform: rotate(-16deg) scale(1);
    }
  }
  @media (width < 820px) {
    .pile {
      width: min(72%, 300px);
    }
  }
</style>
