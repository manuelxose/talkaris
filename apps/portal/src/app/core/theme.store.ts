import { Injectable, PLATFORM_ID, inject, signal } from "@angular/core";
import { isPlatformBrowser } from "@angular/common";

export type ThemePreference = "light" | "dark" | "system";

const STORAGE_KEY = "talkaris-theme";

@Injectable({ providedIn: "root" })
export class ThemeStore {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  readonly preference = signal<ThemePreference>(this.read());

  /** Value for [attr.data-theme]: null means "follow system" (CSS media query). */
  get dataTheme(): "light" | "dark" | null {
    const pref = this.preference();
    return pref === "system" ? null : pref;
  }

  cycle(): void {
    const order: ThemePreference[] = ["system", "light", "dark"];
    const next = order[(order.indexOf(this.preference()) + 1) % order.length];
    this.preference.set(next);
    if (this.isBrowser) {
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // storage unavailable: preference lives for the session only
      }
    }
  }

  private read(): ThemePreference {
    if (!this.isBrowser) {
      return "system";
    }
    try {
      const value = localStorage.getItem(STORAGE_KEY);
      return value === "light" || value === "dark" ? value : "system";
    } catch {
      return "system";
    }
  }
}
