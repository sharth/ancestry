import { afterNextRender, type Injector } from "@angular/core";
import type { FieldTree } from "@angular/forms/signals";

/**
 * Once the list's newly appended last entry has rendered, focuses its first
 * control (in DOM order), so the user can start typing straight away.
 */
export function focusLastEntry<T>(
  list: FieldTree<T[]>,
  injector: Injector,
): void {
  afterNextRender(
    { read: () => list[list.length - 1]?.().focusBoundControl() },
    { injector },
  );
}
