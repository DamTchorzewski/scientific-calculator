<script lang="ts">
  import { theme } from "../app/theme.svelte";
  import { THEMES, type ThemePreference } from "$lib/theme";

  const labels: Record<ThemePreference, string> = { system: "Auto", light: "Light", dark: "Dark" };
</script>

<fieldset class="theme-switch">
  <legend class="visually-hidden">Theme</legend>
  {#each THEMES as option (option)}
    <label class:active={theme.preference === option}>
      <input
        type="radio"
        name="theme"
        value={option}
        checked={theme.preference === option}
        onchange={() => {
          theme.set(option);
        }}
      />
      {labels[option]}
    </label>
  {/each}
</fieldset>

<style>
  .theme-switch {
    display: inline-flex;
    gap: 2px;
    margin: 0;
    padding: 3px;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: var(--surface);
  }
  label {
    position: relative;
    padding: 0.3rem 0.7rem;
    border-radius: 999px;
    font-size: 0.8125rem;
    color: var(--ink-soft);
    cursor: pointer;
  }
  label.active {
    background: var(--ink);
    color: var(--paper);
  }
  input {
    position: absolute;
    inset: 0;
    opacity: 0;
    cursor: pointer;
  }
  label:has(input:focus-visible) {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
</style>
