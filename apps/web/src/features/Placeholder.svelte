<script lang="ts">
  import type { Route } from "$lib/routes";

  let { route }: { route: Route } = $props();
</script>

<section class="page">
  <h1 tabindex="-1">{route.title}</h1>
  <p class="lead">This mode is being built. The roadmap is in the repository's docs/plan.md.</p>
</section>
