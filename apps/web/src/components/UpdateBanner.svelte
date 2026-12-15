<script lang="ts">
  import { updates } from "../app/updates.svelte";
</script>

{#if updates.ready}
  <div class="update" role="status">
    <p>A new version of the calculator is ready.</p>
    <button
      type="button"
      class="primary"
      onclick={() => {
        updates.apply();
      }}
    >
      Reload
    </button>
    <button
      type="button"
      onclick={() => {
        updates.dismiss();
      }}
    >
      Later
    </button>
  </div>
{/if}

<style>
  .update {
    position: fixed;
    right: 1rem;
    bottom: 1rem;
    left: 1rem;
    z-index: 20;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem 0.75rem;
    max-width: 28rem;
    margin-left: auto;
    padding: 0.75rem 1rem;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--ink);
    box-shadow: 0 8px 24px rgb(0 0 0 / 0.18);
  }
  p {
    flex: 1 1 12rem;
    margin: 0;
  }
  button {
    min-height: 2.25rem;
    padding: 0 0.9rem;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: transparent;
    color: var(--ink);
    font: inherit;
    cursor: pointer;
  }
  .primary {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--accent-ink);
  }
</style>
