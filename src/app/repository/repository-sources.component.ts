import { Component, computed, input } from "@angular/core";
import { RouterModule } from "@angular/router";

import type { GedcomDatabase } from "../../gedcom/gedcomDatabase";
import { recordLabel } from "../../util/record-label";
import { sortBy } from "../../util/sort-by";
import { RepositoryCallNumberComponent } from "../repository-call-number/repository-call-number.component";

@Component({
  selector: "app-repository-sources",
  imports: [RouterModule, RepositoryCallNumberComponent],
  templateUrl: "./repository-sources.component.html",
  styleUrl: "./repository.component.css",
})
export class RepositorySourcesComponent {
  readonly xref = input.required<string>();
  readonly ancestryDatabase = input.required<GedcomDatabase>();

  readonly vm = computed(() => {
    const ancestry = this.ancestryDatabase();

    return {
      sources: sortBy(
        Object.values(ancestry.sources)
          .flatMap((source) =>
            source.repositoryLinks.map((repositoryLink) => ({
              source,
              repositoryLink,
            })),
          )
          .filter(
            ({ repositoryLink }) =>
              repositoryLink.repositoryXref == this.xref(),
          )
          .map(({ source, repositoryLink }) => ({
            xref: source.xref,
            label: recordLabel(ancestry, { type: "SOUR", xref: source.xref }),
            callNumbers: repositoryLink.callNumbers,
          })),
        (source) => source.label,
      ),
    };
  });
}
