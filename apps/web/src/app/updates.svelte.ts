/** The service worker: registered in production builds; a waiting new version is offered, never forced. */
class Updates {
  /** A new version is installed and waits for the user's reload. */
  ready = $state(false);
  #waiting: ServiceWorker | null = null;

  register(): void {
    if (!("serviceWorker" in navigator) || !import.meta.env.PROD) return;
    window.addEventListener("load", () => {
      void navigator.serviceWorker.register("/sw.js").then((registration) => {
        if (registration.waiting && navigator.serviceWorker.controller)
          this.#offer(registration.waiting);
        registration.addEventListener("updatefound", () => {
          const worker = registration.installing;
          worker?.addEventListener("statechange", () => {
            // The first install needs no prompt; a later one replaces a running version.
            if (worker.state === "installed" && navigator.serviceWorker.controller)
              this.#offer(worker);
          });
        });
      });
    });
    let reloading = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (reloading || !this.#waiting) return;
      reloading = true;
      location.reload();
    });
  }

  #offer(worker: ServiceWorker): void {
    this.#waiting = worker;
    this.ready = true;
  }

  /** Switches to the waiting version; the page reloads when it takes over. */
  apply(): void {
    this.#waiting?.postMessage("skip-waiting");
  }

  dismiss(): void {
    this.ready = false;
  }
}

export const updates = new Updates();
