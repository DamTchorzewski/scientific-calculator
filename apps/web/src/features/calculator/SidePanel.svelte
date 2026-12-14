<script lang="ts">
  import { ordered, toCsv, toText } from "$lib/history";
  import { download } from "$lib/download";
  import { calculator as calc } from "./calculator.svelte";

  let { onuse }: { onuse: (text: string) => void } = $props();

  const TABS = [
    { id: "history", label: "History" },
    { id: "memory", label: "Memory" },
    { id: "variables", label: "Variables" },
  ] as const;
  type Tab = (typeof TABS)[number]["id"];
  let tab: Tab = $state("history");
  const tabButtons: Record<string, HTMLButtonElement> = {};

  const entries = $derived(ordered(calc.history));
  const variables = $derived(Object.entries(calc.variables).sort(([a], [b]) => a.localeCompare(b)));

  function onTabKey(event: KeyboardEvent): void {
    const index = TABS.findIndex((t) => t.id === tab);
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step && event.key !== "Home" && event.key !== "End") return;
    event.preventDefault();
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? TABS.length - 1
          : (index + step + TABS.length) % TABS.length;
    tab = TABS[next]?.id ?? "history";
    tabButtons[tab]?.focus();
  }

  function exportHistory(kind: "csv" | "txt"): void {
    const stamp = new Date().toISOString().slice(0, 10);
    if (kind === "csv") {
      const delimiter = calc.separator === "," ? ";" : ",";
      download(
        `calculator-history-${stamp}.csv`,
        toCsv(calc.history, calc.local, delimiter),
        "text/csv",
      );
    } else {
      download(`calculator-history-${stamp}.txt`, toText(calc.history, calc.local), "text/plain");
    }
  }
</script>

<aside class="panel" aria-label="History, memory and variables">
  <div class="tabs" role="tablist" aria-label="Panels">
    {#each TABS as t (t.id)}
      <button
        bind:this={tabButtons[t.id]}
        type="button"
        role="tab"
        id="tab-{t.id}"
        aria-selected={tab === t.id}
        aria-controls="panel-{t.id}"
        tabindex={tab === t.id ? 0 : -1}
        onclick={() => (tab = t.id)}
        onkeydown={onTabKey}
      >
        {t.label}
        {#if t.id === "memory" && calc.memory.length}<span class="count">
            {calc.memory.length}
          </span>{/if}
      </button>
    {/each}
  </div>

  {#if tab === "history"}
    <div class="body" role="tabpanel" id="panel-history" aria-labelledby="tab-history">
      {#if entries.length === 0}
        <p class="empty">Calculations you finish with = appear here. Click one to use it again.</p>
      {:else}
        <ol class="list">
          {#each entries as entry (entry.id)}
            <li class:pinned={entry.pinned}>
              <button
                type="button"
                class="use expr"
                aria-label="Insert {calc.local(entry.expression)}"
                onclick={() => {
                  onuse(calc.local(entry.expression));
                }}
              >
                {calc.local(entry.expression)}
              </button>
              <button
                type="button"
                class="use value"
                aria-label="Insert result {calc.local(entry.result)}"
                onclick={() => {
                  onuse(calc.local(entry.result));
                }}
              >
                = {calc.local(entry.result)}
              </button>
              <div class="actions">
                <button
                  type="button"
                  aria-pressed={entry.pinned}
                  aria-label="{entry.pinned ? 'Unpin' : 'Pin'} {calc.local(entry.expression)}"
                  onclick={() => {
                    calc.togglePin(entry.id);
                  }}
                >
                  {entry.pinned ? "Pinned" : "Pin"}
                </button>
                <button
                  type="button"
                  aria-label="Remove {calc.local(entry.expression)}"
                  onclick={() => {
                    calc.removeEntry(entry.id);
                  }}
                >
                  Remove
                </button>
              </div>
            </li>
          {/each}
        </ol>
        <div class="footer">
          <button
            type="button"
            onclick={() => {
              exportHistory("csv");
            }}
          >
            Export CSV
          </button>
          <button
            type="button"
            onclick={() => {
              exportHistory("txt");
            }}
          >
            Export TXT
          </button>
          <button
            type="button"
            onclick={() => {
              calc.clearHistory();
            }}
          >
            Clear
          </button>
        </div>
      {/if}
    </div>
  {:else if tab === "memory"}
    <div class="body" role="tabpanel" id="panel-memory" aria-labelledby="tab-memory">
      {#if calc.memory.length === 0}
        <p class="empty">MS stores the result. M+ and M− add to the newest value, MR inserts it.</p>
      {:else}
        <ol class="list">
          {#each calc.memory as value, index (index)}
            <li>
              <button
                type="button"
                class="use value"
                aria-label="Insert {calc.recall(value)}"
                onclick={() => {
                  onuse(calc.recall(value));
                }}
              >
                {calc.local(value.length > 40 ? calc.recall(value) : value)}
              </button>
              <div class="actions">
                <button
                  type="button"
                  aria-label="Add the result to memory {index + 1}"
                  onclick={() => {
                    calc.memoryAdd(1, index);
                  }}
                >
                  M+
                </button>
                <button
                  type="button"
                  aria-label="Subtract the result from memory {index + 1}"
                  onclick={() => {
                    calc.memoryAdd(-1, index);
                  }}
                >
                  M−
                </button>
                <button
                  type="button"
                  aria-label="Clear memory {index + 1}"
                  onclick={() => {
                    calc.memoryClear(index);
                  }}
                >
                  MC
                </button>
              </div>
            </li>
          {/each}
        </ol>
      {/if}
    </div>
  {:else}
    <div class="body" role="tabpanel" id="panel-variables" aria-labelledby="tab-variables">
      {#if variables.length === 0}
        <p class="empty">
          Type <code>x = 12</code> and press = to make a variable, then use it: <code>2x + 5</code>.
        </p>
      {:else}
        <ul class="list">
          {#each variables as [name, value] (name)}
            <li>
              <button
                type="button"
                class="use expr"
                title="Insert {name}"
                onclick={() => {
                  onuse(name);
                }}
              >
                {name} = {calc.recall(value)}
              </button>
              <div class="actions">
                <button
                  type="button"
                  aria-label="Delete variable {name}"
                  onclick={() => {
                    calc.removeVariable(name);
                  }}
                >
                  Delete
                </button>
              </div>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  {/if}
</aside>

<style>
  .panel {
    display: grid;
    grid-template-rows: auto 1fr;
    min-width: 0;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
  }
  .tabs {
    display: flex;
    border-bottom: 1px solid var(--line);
  }
  [role="tab"] {
    flex: 1;
    padding: 0.6rem 0.5rem;
    border: 0;
    background: transparent;
    color: var(--ink-soft);
    font: inherit;
    font-size: 0.9375rem;
    cursor: pointer;
  }
  [role="tab"][aria-selected="true"] {
    color: var(--ink);
    box-shadow: inset 0 -2px 0 var(--accent);
  }
  .count {
    margin-left: 0.25rem;
    font-family: var(--font-mono);
    font-size: 0.75rem;
  }
  .body {
    display: grid;
    align-content: start;
    gap: 0.5rem;
    max-height: 32rem;
    padding: 0.5rem;
    overflow-y: auto;
  }
  .empty {
    margin: 0.5rem;
    color: var(--ink-soft);
    font-size: 0.9375rem;
  }
  .list {
    display: grid;
    gap: 0.25rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
    padding: 0.4rem 0.5rem;
    border-radius: 8px;
    background: var(--paper);
  }
  li.pinned {
    box-shadow: inset 3px 0 0 var(--accent);
  }
  .use {
    display: block;
    width: 100%;
    padding: 0.1rem 0;
    border: 0;
    background: transparent;
    color: var(--ink);
    font-family: var(--font-mono);
    font-size: 0.875rem;
    text-align: right;
    overflow-wrap: anywhere;
    cursor: pointer;
  }
  .use.expr {
    color: var(--ink-soft);
  }
  .use.value {
    font-size: 1rem;
  }
  .use:hover {
    text-decoration: underline;
  }
  .actions,
  .footer {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 0.25rem;
    margin-top: 0.25rem;
  }
  .actions button,
  .footer button {
    padding: 0.15rem 0.5rem;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: transparent;
    color: var(--ink);
    font: inherit;
    font-size: 0.8125rem;
    cursor: pointer;
  }
  .actions button[aria-pressed="true"] {
    border-color: var(--accent);
    background: var(--accent-soft);
  }
  .footer {
    justify-content: flex-start;
  }
</style>
