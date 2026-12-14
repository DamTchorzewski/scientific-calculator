<script lang="ts">
  import { CalcError, evaluate, format } from "@damreboot/calc-engine";
  import { CATEGORIES, convert, type Category } from "$lib/units";
  import { resolveSeparator, toEngine, type SeparatorSetting } from "$lib/locale";
  import { readStored, writeStored } from "$lib/storage";

  let { title }: { title: string } = $props();

  interface Saved {
    category: string;
    from: string;
    to: string;
    value: string;
  }
  const KEY = "calc.converter";
  const saved = readStored<Partial<Saved>>(KEY, {});
  const first = CATEGORIES[0] as Category;
  const initial = CATEGORIES.find((c) => c.id === saved.category) ?? first;
  const has = (c: Category, id: string | undefined) => c.units.some((u) => u.id === id);

  let categoryId = $state(initial.id);
  let from = $state(has(initial, saved.from) ? (saved.from as string) : initial.defaults[0]);
  let to = $state(has(initial, saved.to) ? (saved.to as string) : initial.defaults[1]);
  let value = $state(typeof saved.value === "string" ? saved.value : "1");
  let copied = $state("");

  const category = $derived(CATEGORIES.find((c) => c.id === categoryId) ?? first);
  // The calculator's separator setting applies here too.
  const separator = $derived(
    resolveSeparator(
      readStored<{ separator?: SeparatorSetting }>("calc.settings", {}).separator ?? "auto",
      navigator.language,
    ),
  );

  $effect(() => {
    writeStored(KEY, { category: categoryId, from, to, value });
  });

  const result = $derived.by(() => {
    if (value.trim() === "") return { ok: true as const, text: "" };
    try {
      // The input may be an expression: `5*12` inches, `1/3` hour.
      const amount = evaluate(toEngine(value, separator), { autoCloseBrackets: true });
      const text = format(convert(amount, category, from, to), { digits: 12 });
      return { ok: true as const, text: separator === "," ? text.replace(".", ",") : text };
    } catch (error) {
      return {
        ok: false as const,
        text: error instanceof CalcError ? error.message : "Invalid number",
      };
    }
  });

  function pickCategory(id: string): void {
    const next = CATEGORIES.find((c) => c.id === id) ?? first;
    categoryId = next.id;
    [from, to] = next.defaults;
  }

  function swap(): void {
    // Read the result before the units change: it is derived from them.
    const converted = result.ok && result.text !== "" ? result.text : undefined;
    [from, to] = [to, from];
    if (converted !== undefined) value = converted;
  }

  async function copy(): Promise<void> {
    if (!result.ok || result.text === "") return;
    try {
      await navigator.clipboard.writeText(result.text);
      copied = `Copied ${result.text}`;
    } catch {
      copied = "Copying is blocked in this browser";
    }
  }

  const unitLabel = (id: string) => {
    const unit = category.units.find((u) => u.id === id);
    return unit ? `${unit.name} (${unit.symbol})` : id;
  };
</script>

<section class="converter">
  <h1 tabindex="-1">{title}</h1>

  <div class="categories" role="radiogroup" aria-label="Category">
    {#each CATEGORIES as c (c.id)}
      <label class="chip">
        <input
          type="radio"
          name="category"
          value={c.id}
          checked={c.id === categoryId}
          onchange={() => {
            pickCategory(c.id);
          }}
        />
        <span>{c.name}</span>
      </label>
    {/each}
  </div>

  <div class="card">
    <div class="side">
      <label for="convert-value">Value</label>
      <input
        id="convert-value"
        class="value"
        inputmode="decimal"
        autocomplete="off"
        spellcheck="false"
        bind:value
        aria-invalid={!result.ok}
        aria-describedby={result.ok ? undefined : "convert-error"}
      />
      <label for="convert-from">From</label>
      <select id="convert-from" bind:value={from}>
        {#each category.units as unit (unit.id)}
          <option value={unit.id}>{unit.name} ({unit.symbol})</option>
        {/each}
      </select>
    </div>

    <button type="button" class="swap" onclick={swap} aria-label="Swap units" title="Swap units">
      <span aria-hidden="true">⇄</span>
    </button>

    <div class="side">
      <span class="label" id="convert-result-label">Result</span>
      <output
        class="value result"
        aria-labelledby="convert-result-label"
        aria-live="polite"
        data-testid="convert-result"
      >
        {result.ok ? result.text : "—"}
      </output>
      <label for="convert-to">To</label>
      <select id="convert-to" bind:value={to}>
        {#each category.units as unit (unit.id)}
          <option value={unit.id}>{unit.name} ({unit.symbol})</option>
        {/each}
      </select>
    </div>
  </div>

  {#if !result.ok}
    <p class="error" id="convert-error" role="alert">{result.text}</p>
  {/if}

  <div class="actions">
    <button type="button" class="action" onclick={copy} disabled={!result.ok || result.text === ""}>
      Copy result
    </button>
    <p class="status" aria-live="polite">{copied}</p>
  </div>

  {#if result.ok && result.text !== ""}
    <p class="sentence">
      {value}
      {unitLabel(from)} = {result.text}
      {unitLabel(to)}
    </p>
  {/if}
</section>

<style>
  .converter {
    display: grid;
    gap: 1rem;
    max-width: 52rem;
  }
  h1 {
    margin: 0;
    font-size: 1.25rem;
  }
  .categories {
    display: flex;
    flex-wrap: wrap;
    gap: 0.375rem;
  }
  .chip {
    position: relative;
  }
  .chip input {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
  .chip span {
    display: block;
    padding: 0.35rem 0.75rem;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: var(--surface);
    color: var(--ink-soft);
    font-size: 0.875rem;
  }
  .chip input:checked + span {
    border-color: var(--ink);
    background: var(--ink);
    color: var(--paper);
  }
  .chip input:focus-visible + span {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
  .card {
    display: grid;
    grid-template-columns: 1fr;
    align-items: center;
    gap: 0.75rem;
    padding: 1rem;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
  }
  @media (min-width: 44rem) {
    .card {
      grid-template-columns: 1fr auto 1fr;
    }
  }
  .side {
    display: grid;
    gap: 0.375rem;
    min-width: 0;
  }
  label,
  .label {
    color: var(--ink-soft);
    font-size: 0.8125rem;
  }
  .value {
    min-width: 0;
    min-height: 3rem;
    padding: 0.5rem 0.75rem;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--display-bg);
    color: var(--display-ink);
    font-family: var(--font-mono);
    font-size: 1.375rem;
    overflow-wrap: anywhere;
  }
  .value[aria-invalid="true"] {
    border-color: var(--danger);
  }
  .result {
    display: flex;
    align-items: center;
  }
  select {
    min-height: 2.5rem;
    padding: 0.4rem 0.5rem;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--key);
    color: var(--ink);
    font: inherit;
  }
  .swap {
    justify-self: center;
    width: 2.75rem;
    height: 2.75rem;
    border: 1px solid var(--key-edge);
    border-radius: 999px;
    background: var(--key);
    color: var(--ink);
    font-size: 1.25rem;
    cursor: pointer;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem;
  }
  .action {
    min-height: 2.5rem;
    padding: 0.4rem 1rem;
    border: 0;
    border-radius: 8px;
    background: var(--accent);
    color: var(--accent-ink);
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }
  .action:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  .status,
  .sentence {
    margin: 0;
    color: var(--ink-soft);
    font-size: 0.875rem;
  }
  .sentence {
    font-family: var(--font-mono);
  }
  .error {
    margin: 0;
    color: var(--danger);
  }
</style>
