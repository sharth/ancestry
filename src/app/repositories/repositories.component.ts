import { Component, computed, input, viewChild } from "@angular/core";
import { RouterLink } from "@angular/router";

import type { GedcomResourceValue } from "../../database/ancestry.service";
import type { GedcomRepository } from "../../gedcom/gedcomRepository";
import { GedcomEditorButtonComponent } from "../gedcom-editor-button/gedcom-editor-button.component";
import type { ComponentWithUnsavedChanges } from "../unsaved-changes.guard";

@Component({
  selector: "app-repositories",
  imports: [RouterLink, GedcomEditorButtonComponent],
  templateUrl: "./repositories.component.html",
  styleUrl: "./repositories.component.css",
})
export class RepositoriesComponent implements ComponentWithUnsavedChanges {
  readonly gedcom = input.required<GedcomResourceValue>();
  readonly ancestryDatabase = computed(() => this.gedcom().gedcomDatabase);

  readonly gedcomEditorButton = viewChild(GedcomEditorButtonComponent);

  hasUnsavedChanges(): boolean {
    return this.gedcomEditorButton()?.hasUnsavedChanges() ?? false;
  }

  readonly vm = computed(() => {
    const ancestryDatabase = this.ancestryDatabase();
    const repositories = Object.values(ancestryDatabase.repositories);
    // Sort by the same label the template shows for each repository.
    const label = (repository: GedcomRepository) =>
      repository.name || repository.xref;
    repositories.sort((lhs, rhs) => label(lhs).localeCompare(label(rhs)));

    return { repositories };
  });
}
