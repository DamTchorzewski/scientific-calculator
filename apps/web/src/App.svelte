<script lang="ts">
  import { router } from "./app/router.svelte";
  import { theme } from "./app/theme.svelte";
  import { documentTitle } from "$lib/routes";
  import AppHeader from "./components/AppHeader.svelte";
  import AppFooter from "./components/AppFooter.svelte";
  import Placeholder from "./features/Placeholder.svelte";
  import AboutPage from "./features/about/AboutPage.svelte";
  import NotFoundPage from "./features/NotFoundPage.svelte";

  $effect(() => {
    theme.apply();
  });

  $effect(() => {
    document.title = documentTitle(router.route);
  });
</script>

<a class="skip-link" href="#main">Skip to content</a>
<AppHeader />
<main id="main" tabindex="-1">
  {#if router.route.path === "/about"}
    <AboutPage />
  {:else if router.route.mode}
    <Placeholder route={router.route} />
  {:else}
    <NotFoundPage />
  {/if}
</main>
<AppFooter />
