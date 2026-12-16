<script lang="ts">
  import ScratchpadPage from "../scratchpad/ScratchpadPage.svelte";
  import GraphPage from "../graph/GraphPage.svelte";
  import FloatInspector from "../programmer/FloatInspector.svelte";

  let { title }: { title: string } = $props();
</script>

<section class="workbench" aria-labelledby="bench-title">
  <div class="intro">
    <h1 id="bench-title" tabindex="-1">{title}</h1>
    <p class="soft">
      The scratchpad, the plotter and the IEEE-754 inspector side by side. Each keeps the same
      sheet, functions and value as its own mode.
    </p>
  </div>
  <div class="panes">
    <div class="slot">
      <ScratchpadPage title="Scratchpad" pane />
    </div>
    <div class="slot">
      <GraphPage title="Plotter" pane />
    </div>
    <div class="slot">
      <FloatInspector pane />
    </div>
  </div>
</section>

<style>
  .workbench {
    display: grid;
    gap: 0.85rem;
  }
  .intro {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.25rem 1rem;
  }
  h1 {
    margin: 0;
    font-size: 1.125rem;
  }
  .soft {
    margin: 0;
    color: var(--ink-soft);
    font-size: 0.8125rem;
  }
  .panes {
    display: grid;
    gap: 1rem;
    align-items: stretch;
  }
  /* Every pane is a card of the same height: the component inside draws its title bar and footer. */
  .slot {
    min-width: 0;
    overflow: hidden;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--panel);
    box-shadow: 0 1px 0 rgb(255 255 255 / 0.03) inset;
  }
  @media (min-width: 64rem) {
    .panes {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .slot:last-child {
      grid-column: 1 / -1;
    }
  }
  @media (min-width: 80rem) {
    .panes {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr) minmax(0, 1fr);
      min-height: calc(100dvh - 9.5rem);
    }
    .slot:last-child {
      grid-column: auto;
    }
  }
</style>
