import { Component, computed, input } from "@angular/core";
import { RouterLink } from "@angular/router";

import type { GedcomResourceValue } from "../../database/ancestry.service";
import type { GedcomRepository } from "../../gedcom/gedcomRepository";
import { GedcomEditorButtonComponent } from "../gedcom-editor-button/gedcom-editor-button.component";

@Component({
  selector: "app-repositories",
  imports: [RouterLink, GedcomEditorButtonComponent],
  templateUrl: "./repositories.component.html",
  styleUrl: "./repositories.component.css",
})
export class RepositoriesComponent {
  readonly gedcom = input.required<GedcomResourceValue>();
  readonly ancestryDatabase = computed(() => this.gedcom().gedcomDatabase);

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
