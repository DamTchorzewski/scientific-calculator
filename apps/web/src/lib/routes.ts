/** The app's name, in one place: the header, the titles and index.html read it; a test keeps the manifest in step. */
export const PRODUCT_NAME = "Calqo";

/** Every page of the app: the calculator modes first, then the information pages. */
export interface Route {
  path: string;
  /** Short label in the mode switcher. */
  label: string;
  /** The page's `<h1>` and the start of the document title. */
  title: string;
  /** Whether the route is a calculator mode (shown in the mode switcher). */
  mode: boolean;
}

export const ROUTES: readonly Route[] = [
  { path: "/", label: "Basic", title: "Basic calculator", mode: true },
  { path: "/scientific", label: "Scientific", title: "Scientific calculator", mode: true },
  { path: "/workbench", label: "Workbench", title: "Workbench", mode: true },
  { path: "/scratchpad", label: "Scratchpad", title: "Math scratchpad", mode: true },
  { path: "/programmer", label: "Programmer", title: "Programmer calculator", mode: true },
  { path: "/graph", label: "Graph", title: "Function graphs", mode: true },
  { path: "/converter", label: "Converter", title: "Unit converter", mode: true },
  { path: "/about", label: "About", title: "About and privacy", mode: false },
];

export const NOT_FOUND: Route = { path: "", label: "", title: "Page not found", mode: false };

/** The route of a path; a trailing slash is ignored, an unknown path gives NOT_FOUND. */
export function resolveRoute(pathname: string): Route {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return ROUTES.find((r) => r.path === path) ?? NOT_FOUND;
}

/** The document title of a route. */
export function documentTitle(route: Route): string {
  return `${route.title} · ${PRODUCT_NAME}`;
}
