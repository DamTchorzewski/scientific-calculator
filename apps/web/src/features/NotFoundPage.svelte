<script lang="ts">
  import { navigate } from "../app/router.svelte";
</script>

<section class="page">
  <h1 tabindex="-1">Page not found</h1>
  <p class="lead">
    There is nothing at this address. <a href="/" onclick={navigate}>Open the calculator</a>.
  </p>
</section>
