import { isDark, parseTheme, THEME_KEY, type ThemePreference } from "$lib/theme";
import { readStored, writeStored } from "$lib/storage";

/** The theme preference, stored in localStorage and applied as `data-theme` on <html>. */
class Theme {
  preference: ThemePreference = $state(parseTheme(readStored(THEME_KEY, "system")));
  #query = window.matchMedia("(prefers-color-scheme: dark)");
  #systemDark = $state(this.#query.matches);
  dark = $derived(isDark(this.preference, this.#systemDark));

  constructor() {
    this.#query.addEventListener("change", (e) => {
      this.#systemDark = e.matches;
    });
  }

  set(preference: ThemePreference): void {
    this.preference = preference;
    writeStored(THEME_KEY, preference);
  }

  /** Writes the theme to the document; called from an effect in the shell. */
  apply(): void {
    document.documentElement.dataset.theme = this.dark ? "dark" : "light";
  }
}

export const theme = new Theme();
