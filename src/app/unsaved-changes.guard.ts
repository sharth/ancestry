import { DestroyRef, inject, Service } from "@angular/core";
import type { CanActivateChildFn } from "@angular/router";

/** Tracks whatever on the page holds unsaved edits, so leaving can ask first. */
@Service()
export class UnsavedChangesService {
  private readonly checks = new Set<() => boolean>();

  hasUnsavedChanges(): boolean {
    return [...this.checks].some((check) => check());
  }

  /** Must be called in an injection context: `check` is unregistered when
   * the caller is destroyed. */
  register(check: () => boolean) {
    this.checks.add(check);
    inject(DestroyRef).onDestroy(() => this.checks.delete(check));
  }
}

export const confirmUnsavedChangesGuard: CanActivateChildFn = () => {
  if (!inject(UnsavedChangesService).hasUnsavedChanges()) {
    return true;
  }
  return confirm("You have unsaved changes. Leave without saving?");
};
