<script lang="ts">
  import { onDestroy, onMount } from "svelte";
  import type { AngleUnit } from "@damreboot/calc-engine";
  import { currentRates, fetchRates, type RateTable } from "$lib/currency";
  import { download } from "$lib/download";
  import {
    evaluateSheet,
    lineTone,
    SAMPLE_SHEET,
    sheetVariables,
    type LineResult,
  } from "$lib/scratchpad";
  import { readStored, writeStored } from "$lib/storage";
  import { createEditor, type ScratchpadEditor } from "./editor";

  /** `pane`: shown as one pane of the workbench, with an h2 and without the side tools. */
  let { title, pane = false }: { title: string; pane?: boolean } = $props();

  const KEY = "calc.scratchpad";
  const stored = readStored<{ text?: string; angle?: AngleUnit }>(KEY, {});
  let text = $state(typeof stored.text === "string" ? stored.text : SAMPLE_SHEET);
  let angle: AngleUnit = $state(stored.angle === "deg" ? "deg" : "rad");
  let cursorLine = $state(1);
  let rates: RateTable = $state(currentRates());
  let ratesStatus = $state("");
  let updating = $state(false);

  const lines = $derived(text.split("\n"));
  const results: LineResult[] = $derived(evaluateSheet(lines, { rates, angle }));
  const variables = $derived(sheetVariables(results));
  const errors = $derived(results.filter((r) => r.kind === "error").length);

  /** The result read out for the line with the cursor, after typing pauses. */
  let announcement = $state("");
  let timer: ReturnType<typeof setTimeout> | undefined;
  function announce(): void {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const r = results[cursorLine - 1];
      announcement =
        r?.kind === "value"
          ? `Line ${String(cursorLine)}: ${r.display}`
          : r?.kind === "error"
            ? `Line ${String(cursorLine)}: error, ${r.message}`
            : "";
    }, 700);
  }

  let host: HTMLDivElement | undefined = $state();
  let editor: ScratchpadEditor | undefined;

  onMount(() => {
    if (!host) return;
    editor = createEditor(
      host,
      text,
      (next, line) => {
        const changed = next !== text;
        text = next;
        cursorLine = line;
        if (changed) announce();
      },
      "Scratchpad: one calculation per line",
    );
  });
  onDestroy(() => {
    clearTimeout(timer);
    editor?.view.destroy();
  });

  // The results column follows the text, the rates and the angle unit.
  $effect(() => {
    const views = results.map((r, k) =>
      r.kind === "value"
        ? { text: r.display, error: false, tone: lineTone(lines[k] ?? "", r) }
        : r.kind === "error"
          ? { text: r.message, error: true }
          : null,
    );
    editor?.showResults(views);
  });

  $effect(() => {
    writeStored(KEY, { text, angle });
  });

  async function updateRates(): Promise<void> {
    updating = true;
    ratesStatus = "Asking the NBP…";
    try {
      rates = await fetchRates();
      ratesStatus = `Updated: NBP table ${rates.table} of ${rates.date}.`;
    } catch (error) {
      const reason = error instanceof Error ? error.message : "no answer";
      ratesStatus = `Could not update (${reason}). Still using the rates of ${rates.date}.`;
    } finally {
      updating = false;
    }
  }

  function exportText(): void {
    const out = lines
      .map((line, k) => {
        const r = results[k];
        return r?.kind === "value" ? `${line}  = ${r.display}` : line;
      })
      .join("\n");
    download(`scratchpad-${new Date().toISOString().slice(0, 10)}.txt`, `${out}\n`, "text/plain");
  }

  const dateLabel = $derived(
    new Date(`${rates.date}T12:00:00Z`).toLocaleDateString("en-GB", {
      year: "numeric",
      month: "short",
      day: "numeric",
    }),
  );
  const codes = $derived(Object.keys(rates.rates).sort());
</script>

<section class="scratchpad" class:pane aria-labelledby="pad-title">
  <div class="head">
    <svelte:element this={pane ? "h2" : "h1"} id="pad-title" class="title" tabindex="-1">
      {title}
    </svelte:element>
    <div class="actions">
      <fieldset class="segmented">
        <legend class="visually-hidden">Angle unit</legend>
        {#each [["rad", "RAD"], ["deg", "DEG"]] as [id, name] (id)}
          <label>
            <input type="radio" name="pad-angle" value={id} bind:group={angle} />
            <span>{name}</span>
          </label>
        {/each}
      </fieldset>
      <button type="button" class="action" onclick={() => editor?.replace("")}>New sheet</button>
      <button type="button" class="action" onclick={() => editor?.replace(SAMPLE_SHEET)}>
        Example
      </button>
      {#if !pane}
        <button type="button" class="action" onclick={exportText}>Export</button>
      {/if}
    </div>
  </div>

  <div class="panes">
    <div class="editor-pane">
      <div class="editor" bind:this={host} data-testid="scratchpad-editor"></div>
      <p class="status">
        <span data-testid="pad-variables">
          Variables: {variables.length ? variables.join(", ") : "none"}
        </span>
        <span>
          {errors ? `${String(errors)} line${errors === 1 ? "" : "s"} with errors` : "No errors"}
          <span class="local">· worked out on this device</span>
        </span>
      </p>
      <p class="visually-hidden" role="status" aria-live="polite" data-testid="pad-announcement">
        {announcement}
      </p>
      <svelte:element this={pane ? "h3" : "h2"} class="visually-hidden">Results</svelte:element>
      <ol class="visually-hidden" data-testid="pad-results">
        {#each results as r, k (k)}
          {#if r.kind === "value" || r.kind === "error"}
            <li>
              Line {k + 1}: {r.kind === "value" ? r.display : `error, ${r.message}`}
            </li>
          {/if}
        {/each}
      </ol>
    </div>

    {#if !pane}
      <aside class="side" aria-label="Scratchpad tools">
        <section aria-labelledby="rates-title">
          <h2 id="rates-title">Exchange rates</h2>
          <p class="rates" data-testid="rates-date">
            <strong>{rates.source}</strong> mid rates of
            <time datetime={rates.date}>{dateLabel}</time>
            <span class="soft">· table {rates.table}</span>
          </p>
          <button type="button" class="action" onclick={updateRates} disabled={updating}>
            {updating ? "Updating…" : "Update rates"}
          </button>
          <p class="soft" role="status" data-testid="rates-status">{ratesStatus}</p>
          <p class="soft">
            Rates work offline. <em>Update</em> asks api.nbp.pl for today's table, only when you press
            it; nothing about you is sent.
          </p>
          <details>
            <summary>{codes.length} currencies</summary>
            <p class="codes">{codes.join(" ")}</p>
          </details>
        </section>

        <section aria-labelledby="syntax-title" id="scratchpad-help">
          <h2 id="syntax-title">How lines read</h2>
          <dl class="syntax">
            <dt><code>netto = 12000 PLN</code></dt>
            <dd>a variable with a currency or unit</dd>
            <dt><code>netto in EUR</code></dt>
            <dd>convert with <code>in</code>, <code>to</code> or <code>as</code></dd>
            <dt><code>15% of 4500</code></dt>
            <dd>also <code>20% off 80</code>, <code>8% on 100</code>, <code>100 + 23%</code></dd>
            <dt><code>5 km + 300 m</code></dt>
            <dd>units of one kind add up</dd>
            <dt><code>total</code>, <code>ans</code></dt>
            <dd>the lines above since a blank line; the line before</dd>
            <dt><code>solve(x^2 = 2x + 3)</code></dt>
            <dd>roots; <code>diff(x^3)</code> a derivative</dd>
            <dt><code>// note</code>, <code># note</code></dt>
            <dd>comments</dd>
          </dl>
        </section>
      </aside>
    {/if}
  </div>
</section>

<style>
  .scratchpad {
    display: grid;
    gap: 1rem;
  }
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
  }
  .title {
    margin: 0;
    font-size: 1.25rem;
  }
  .pane .title {
    font-size: 1rem;
  }
  /* As a workbench pane: a title bar, the editor filling the card, the status line as its footer. */
  .pane {
    display: flex;
    flex-direction: column;
    gap: 0;
    height: 100%;
  }
  .pane .head {
    padding: 0.7rem 1rem;
    border-bottom: 1px solid var(--line);
  }
  .pane .panes {
    flex: 1;
    grid-template-columns: minmax(0, 1fr);
    align-items: stretch;
  }
  .pane .editor-pane {
    grid-template-rows: minmax(0, 1fr) auto;
    border: 0;
    border-radius: 0;
  }
  .pane .editor {
    max-height: none;
  }
  .pane .editor,
  .pane .editor :global(.cm-editor) {
    min-height: 30rem;
  }
  h2 {
    margin: 0 0 0.5rem;
    font-size: 1rem;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.4rem;
  }
  .segmented {
    display: inline-flex;
    margin: 0;
    padding: 2px;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--surface);
  }
  .segmented label {
    position: relative;
  }
  .segmented input {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
  .segmented span {
    display: block;
    padding: 0.25rem 0.6rem;
    border-radius: 6px;
    color: var(--ink-soft);
    font-family: var(--font-mono);
    font-size: 0.8125rem;
  }
  .segmented input:checked + span {
    background: var(--paper);
    color: var(--ink);
    box-shadow: inset 0 -2px 0 var(--accent);
  }
  .segmented input:focus-visible + span {
    outline: 2px solid var(--focus);
    outline-offset: 1px;
  }
  .action {
    min-height: 2rem;
    padding: 0 0.7rem;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: var(--surface);
    color: var(--ink);
    font: inherit;
    font-size: 0.875rem;
    cursor: pointer;
  }
  .action:disabled {
    color: var(--ink-soft);
    cursor: default;
  }
  .panes {
    display: grid;
    gap: 1rem;
    align-items: start;
  }
  @media (min-width: 64rem) {
    .panes {
      grid-template-columns: minmax(0, 1fr) 20rem;
    }
  }
  .editor-pane {
    display: grid;
    min-width: 0;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    overflow: hidden;
    background: var(--panel);
  }
  .editor {
    min-height: 24rem;
    max-height: 70vh;
    overflow: auto;
  }
  .editor :global(.cm-editor) {
    min-height: 24rem;
  }
  .status {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0.5rem;
    margin: 0;
    padding: 0.5rem 0.75rem;
    border-top: 1px solid var(--line);
    color: var(--ink-soft);
    font-family: var(--font-mono);
    font-size: 0.75rem;
  }
  .local {
    opacity: 0.85;
  }
  .side {
    display: grid;
    gap: 1rem;
  }
  .side > section {
    padding: 1rem;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--panel);
  }
  .rates {
    margin: 0 0 0.6rem;
    font-size: 0.9375rem;
  }
  .soft {
    margin: 0.5rem 0 0;
    color: var(--ink-soft);
    font-size: 0.8125rem;
  }
  .soft:empty {
    display: none;
  }
  details {
    margin-top: 0.5rem;
    font-size: 0.8125rem;
  }
  summary {
    cursor: pointer;
  }
  .codes {
    margin: 0.4rem 0 0;
    font-family: var(--font-mono);
    word-spacing: 0.3em;
  }
  .syntax {
    display: grid;
    gap: 0.15rem;
    margin: 0;
    font-size: 0.8125rem;
  }
  .syntax dt {
    margin-top: 0.4rem;
  }
  .syntax dt code {
    color: var(--accent);
  }
  .syntax dd {
    margin: 0;
    color: var(--ink-soft);
  }
</style>
