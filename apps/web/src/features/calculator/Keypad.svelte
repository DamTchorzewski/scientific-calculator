<script lang="ts">
  import type { Key } from "./keys";

  let {
    keys,
    columns,
    label,
    onpress,
  }: {
    keys: Key[];
    columns: number;
    label: string;
    onpress: (key: Key, event: MouseEvent) => void;
  } = $props();

  /** The visible label must be part of the accessible name (WCAG 2.5.3): `sin, sine`; symbols get a word. */
  const accessibleName = (key: Key): string =>
    /[A-Za-z]/.test(key.label) && key.label.toLowerCase() !== key.name.toLowerCase()
      ? `${key.label}, ${key.name}`
      : key.name;
</script>

<div class="keypad" role="group" aria-label={label} style:--columns={columns}>
  {#each keys as key (key.id)}
    <button
      type="button"
      class="key {key.kind}"
      aria-label={accessibleName(key)}
      aria-keyshortcuts={key.shortcut}
      title={key.shortcut ? `${key.name} (${key.shortcut})` : key.name}
      data-key={key.id}
      onclick={(event) => {
        onpress(key, event);
      }}
    >
      {key.label}
    </button>
  {/each}
</div>

<style>
  .keypad {
    display: grid;
    grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
    gap: 0.35rem;
  }
  .key {
    min-height: 3rem;
    padding: 0 0.25rem;
    border: 1px solid var(--key-edge);
    border-bottom-width: 2px;
    border-radius: 10px;
    background: var(--key);
    color: var(--ink);
    font-family: var(--font-mono);
    font-size: 1.125rem;
    cursor: pointer;
    touch-action: manipulation;
    transition: transform 80ms ease-out;
  }
  .key:active {
    transform: translateY(1px);
  }
  .key:hover {
    filter: brightness(0.97);
  }
  .op,
  .util {
    background: var(--key-op);
  }
  .fn {
    background: var(--key-fn);
    font-size: 0.9375rem;
  }
  .eq {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--accent-ink);
    font-weight: 600;
  }
  @media (max-width: 30rem) {
    .key {
      min-height: 2.75rem;
    }
    .fn {
      font-size: 0.8125rem;
    }
  }
</style>
