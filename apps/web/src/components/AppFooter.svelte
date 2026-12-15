<script lang="ts">
  import { navigate } from "../app/router.svelte";
</script>

<footer class="app-footer">
  <p>
    Open source under the MIT license. Everything runs in your browser.
    <a href="/about" onclick={navigate}>About and privacy</a>
  </p>
  <p>
    Made by <a href="https://damreboot.pl">DamReboot</a> ·
    <a href="https://github.com/DamTchorzewski/scientific-calculator">Source code</a>
  </p>
</footer>

<style>
  .app-footer {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0.5rem 2rem;
    width: 100%;
    max-width: var(--page-width);
    margin: 0 auto;
    padding: 2rem var(--gutter) 2.5rem;
    color: var(--ink-soft);
    font-size: 0.875rem;
  }
  p {
    margin: 0;
  }
  a {
    color: inherit;
  }
</style>
