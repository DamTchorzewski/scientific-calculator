<script lang="ts">
  import { router } from "./app/router.svelte";
  import { theme } from "./app/theme.svelte";
  import { documentTitle } from "$lib/routes";
  import AppHeader from "./components/AppHeader.svelte";
  import AppFooter from "./components/AppFooter.svelte";
  import UpdateBanner from "./components/UpdateBanner.svelte";
  import CalculatorPage from "./features/calculator/CalculatorPage.svelte";
  import AboutPage from "./features/about/AboutPage.svelte";
  import NotFoundPage from "./features/NotFoundPage.svelte";

  $effect(() => {
    theme.apply();
  });

  $effect(() => {
    document.title = documentTitle(router.route);
  });

  // The calculator is the first screen; the other modes load when opened (performance.md).
  const loaders = {
    "/workbench": () => import("./features/workbench/WorkbenchPage.svelte"),
    "/scratchpad": () => import("./features/scratchpad/ScratchpadPage.svelte"),
    "/programmer": () => import("./features/programmer/ProgrammerPage.svelte"),
    "/graph": () => import("./features/graph/GraphPage.svelte"),
    "/converter": () => import("./features/converter/ConverterPage.svelte"),
  } as const;
  const lazy = $derived(
    Object.hasOwn(loaders, router.route.path)
      ? loaders[router.route.path as keyof typeof loaders]()
      : undefined,
  );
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
  {:else if lazy}
    {#await lazy}
      <p class="loading" aria-busy="true">Loading…</p>
    {:then module}
      <module.default title={router.route.title} />
    {:catch}
      <p class="loading" role="alert">
        This mode could not be loaded. Check the connection and reload.
      </p>
    {/await}
  {:else}
    <NotFoundPage />
  {/if}
</main>
<AppFooter />
<UpdateBanner />
