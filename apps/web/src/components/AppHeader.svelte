<script lang="ts">
  import { navigate, router } from "../app/router.svelte";
  import { PRODUCT_NAME, ROUTES } from "$lib/routes";
  import BrandMark from "./BrandMark.svelte";
  import ThemeSwitch from "./ThemeSwitch.svelte";

  const modes = ROUTES.filter((r) => r.mode);
  // The last word is shown softer: "Scientific Calculator" → "Scientific" + " Calculator".
  const nameHead = PRODUCT_NAME.split(" ").slice(0, -1).join(" ") || PRODUCT_NAME;
  const nameTail = PRODUCT_NAME.includes(" ") ? ` ${PRODUCT_NAME.split(" ").at(-1) ?? ""}` : "";
</script>

<header class="app-header">
  <a class="brand" href="/" onclick={navigate}>
    <BrandMark />
    <span>{nameHead}<span class="brand-soft">{nameTail}</span></span>
  </a>
  <nav aria-label="Modes">
    <ul>
      {#each modes as mode (mode.path)}
        <li>
          <a
            href={mode.path}
            onclick={navigate}
            aria-current={router.route.path === mode.path ? "page" : undefined}
          >
            {mode.label}
          </a>
        </li>
      {/each}
    </ul>
  </nav>
  <ThemeSwitch />
</header>

<style>
  .app-header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem 1.5rem;
    width: 100%;
    max-width: var(--page-width);
    margin: 0 auto 0.75rem;
    padding: 0.85rem var(--gutter);
    border-bottom: 1px solid var(--line);
  }
  .brand {
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    font-weight: 650;
    letter-spacing: -0.01em;
    color: var(--ink);
    text-decoration: none;
  }
  .brand-soft {
    color: var(--ink-soft);
    font-weight: 450;
  }
  @media (max-width: 30rem) {
    .brand-soft {
      display: none;
    }
  }
  nav {
    flex: 1 1 auto;
    order: 3;
    width: 100%;
    min-width: 0;
    overflow-x: auto;
  }
  ul {
    display: inline-flex;
    gap: 2px;
    margin: 0;
    padding: 3px;
    border: 1px solid var(--line);
    border-radius: 10px;
    background: var(--panel);
    list-style: none;
  }
  nav a {
    display: block;
    padding: 0.4rem 0.8rem;
    border-radius: 7px;
    color: var(--ink-soft);
    font-size: 0.9375rem;
    text-decoration: none;
    white-space: nowrap;
  }
  nav a:hover {
    color: var(--ink);
    background: var(--surface);
  }
  nav a[aria-current="page"] {
    color: var(--ink);
    background: var(--surface-strong);
    box-shadow: inset 0 -2px 0 var(--accent);
  }
  .app-header :global(.theme-switch) {
    margin-left: auto;
  }
  @media (min-width: 60rem) {
    nav {
      order: 0;
      width: auto;
    }
    .app-header :global(.theme-switch) {
      margin-left: 0;
    }
  }
</style>
