<script lang="ts">
  const version = __APP_VERSION__;
</script>

<section class="page prose">
  <h1 tabindex="-1">About and privacy</h1>
  <p class="lead">
    Scientific Calculator is an open-source calculator that works in your browser, also without a
    connection.
  </p>
  <h2>Exact decimal math</h2>
  <p>
    Results are computed with decimal numbers, not the binary floating point most calculators in the
    browser use, so 0.1 + 0.2 is 0.3. The expression is read by its own parser; nothing is run with
    <code>eval</code>.
  </p>
  <h2>Privacy</h2>
  <p>
    Nothing you type leaves your device. The app sends no analytics, sets no cookies and calls no
    server. Your theme, history and memory are kept in this browser's local storage, and you can
    clear them at any time.
  </p>
  <h2>Source code</h2>
  <p>
    The code is MIT-licensed and published on
    <a href="https://github.com/DamTchorzewski/scientific-calculator">GitHub</a>.
  </p>
  <p class="version">Version {version}</p>
</section>

<style>
  .version {
    color: var(--ink-soft);
    font-family: var(--font-mono);
    font-size: 0.875rem;
  }
</style>
