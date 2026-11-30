import { Component, computed, input, viewChild } from "@angular/core";
import { RouterLink } from "@angular/router";

import type { GedcomResourceValue } from "../../database/ancestry.service";
import type { GedcomMultimedia } from "../../gedcom/gedcomMultimedia";
import { GedcomEditorButtonComponent } from "../gedcom-editor-button/gedcom-editor-button.component";
import type { ComponentWithUnsavedChanges } from "../unsaved-changes.guard";

@Component({
  selector: "app-multimedias",
  imports: [RouterLink, GedcomEditorButtonComponent],
  templateUrl: "./multimedias.component.html",
  styleUrl: "./multimedias.component.css",
})
export class MultimediasComponent implements ComponentWithUnsavedChanges {
  readonly gedcom = input.required<GedcomResourceValue>();
  readonly ancestryDatabase = computed(() => this.gedcom().gedcomDatabase);

  readonly gedcomEditorButton = viewChild(GedcomEditorButtonComponent);

  hasUnsavedChanges(): boolean {
    return this.gedcomEditorButton()?.hasUnsavedChanges() ?? false;
  }

  readonly vm = computed(() => {
    const ancestryDatabase = this.ancestryDatabase();
    const multimedias = Object.values(ancestryDatabase.multimedias);
    // Sort by the same label the template shows for each multimedia.
    const label = (multimedia: GedcomMultimedia) =>
      multimedia.title || multimedia.filePath || multimedia.xref;
    multimedias.sort((lhs, rhs) => label(lhs).localeCompare(label(rhs)));

    return { multimedias };
  });
}
