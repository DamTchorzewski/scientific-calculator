<script lang="ts">
  import { router } from "./app/router.svelte";
  import { theme } from "./app/theme.svelte";
  import { documentTitle } from "$lib/routes";
  import AppHeader from "./components/AppHeader.svelte";
  import AppFooter from "./components/AppFooter.svelte";
  import ProgrammerPage from "./features/programmer/ProgrammerPage.svelte";
  import GraphPage from "./features/graph/GraphPage.svelte";
  import ConverterPage from "./features/converter/ConverterPage.svelte";
  import CalculatorPage from "./features/calculator/CalculatorPage.svelte";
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
  {:else if router.route.path === "/" || router.route.path === "/scientific"}
    {#key router.route.path}
      <CalculatorPage scientific={router.route.path === "/scientific"} title={router.route.title} />
    {/key}
  {:else if router.route.path === "/programmer"}
    <ProgrammerPage title={router.route.title} />
  {:else if router.route.path === "/graph"}
    <GraphPage title={router.route.title} />
  {:else if router.route.path === "/converter"}
    <ConverterPage title={router.route.title} />
  {:else}
    <NotFoundPage />
  {/if}
</main>
<AppFooter />
