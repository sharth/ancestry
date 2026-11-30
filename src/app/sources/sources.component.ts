import { Component, computed, input, viewChild } from "@angular/core";
import { RouterLink } from "@angular/router";

import type { GedcomResourceValue } from "../../database/ancestry.service";
import type { GedcomSource } from "../../gedcom/gedcomSource";
import { EditorButtonComponent } from "../editor-button/editor-button.component";
import type { ComponentWithUnsavedChanges } from "../unsaved-changes.guard";

@Component({
  selector: "app-sources",
  imports: [RouterLink, EditorButtonComponent],
  templateUrl: "./sources.component.html",
  styleUrl: "./sources.component.css",
})
export class SourcesComponent implements ComponentWithUnsavedChanges {
  readonly gedcom = input.required<GedcomResourceValue>();
  readonly ancestryDatabase = computed(() => this.gedcom().gedcomDatabase);

  readonly editorButton = viewChild(EditorButtonComponent);

  hasUnsavedChanges(): boolean {
    return this.editorButton()?.hasUnsavedChanges() ?? false;
  }

  vm = computed(() => {
    const ancestryDatabase = this.ancestryDatabase();
    const sources = Object.values(ancestryDatabase.sources);
    // Sort by the same label the template shows for each source.
    const label = (source: GedcomSource) => source.abbr || source.xref;
    sources.sort((lhs, rhs) => label(lhs).localeCompare(label(rhs)));

    return { sources };
  });
}
