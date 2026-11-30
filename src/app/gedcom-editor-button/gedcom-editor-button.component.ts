import { Component, input, viewChild } from "@angular/core";

import type { GedcomDatabase } from "../../gedcom/gedcomDatabase";
import { GedcomEditorDialogComponent } from "../gedcom-editor-dialog/gedcom-editor-dialog.component";
import type { TabInformation } from "../gedcom-editor/gedcom-editor-interface";
import type { ComponentWithUnsavedChanges } from "../unsaved-changes.guard";

/**
 * The round button in a page's bottom-right corner that opens the editor
 * dialog on the given tabs: a pencil to edit the page's record, or a plus
 * to add a new one.
 */
@Component({
  selector: "app-gedcom-editor-button",
  imports: [GedcomEditorDialogComponent],
  templateUrl: "./gedcom-editor-button.component.html",
})
export class GedcomEditorButtonComponent implements ComponentWithUnsavedChanges {
  readonly tabs = input.required<TabInformation[]>();
  readonly ancestryDatabase = input.required<GedcomDatabase>();
  readonly icon = input.required<"pencil" | "plus">();
  /** The button's accessible name, e.g. "Edit source". */
  readonly label = input.required<string>();

  readonly editDialog = viewChild.required(GedcomEditorDialogComponent);

  hasUnsavedChanges(): boolean {
    return this.editDialog().hasUnsavedChanges();
  }
}
