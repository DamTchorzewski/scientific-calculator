import { documentTitle, resolveRoute, type Route } from "$lib/routes";

/** The current location as reactive state; the History API drives it, no router library. */
class Router {
  path = $state(typeof location === "undefined" ? "/" : location.pathname);
  route: Route = $derived(resolveRoute(this.path));

  constructor() {
    if (typeof window !== "undefined") {
      window.addEventListener("popstate", () => {
        this.path = location.pathname;
      });
    }
  }

  /** Moves to a path inside the app, updates the title and puts focus on the new page's heading. */
  go(path: string): void {
    if (path === this.path) return;
    history.pushState({}, "", path);
    this.path = path;
    queueMicrotask(() => {
      document.title = documentTitle(this.route);
      document.querySelector<HTMLElement>("main h1")?.focus();
    });
  }
}

export const router = new Router();

/** A click handler for links inside the app: plain clicks stay in the app, modified clicks open a tab. */
export function navigate(event: MouseEvent): void {
  const link = event.currentTarget as HTMLAnchorElement;
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
    return;
  event.preventDefault();
  router.go(link.pathname);
}
