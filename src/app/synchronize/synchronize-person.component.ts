import { Component, computed, inject, input } from "@angular/core";
import { RouterModule } from "@angular/router";

import type { GedcomResourceValue } from "../../database/ancestry.service";
import { SynchronizeService } from "../../database/synchronize.service";
import { labelGedcomIndividual } from "../../gedcom/gedcomIndividual";
import {
  externalIdentifierLink,
  familySearchPersonIdType,
} from "../../util/external-identifier-link";
import {
  compareFamilySearchPerson,
  type ComparisonStatus,
} from "./familysearch-compare";
import { linkFamilySearchPeople } from "./familysearch-link";

const statusWords = {
  same: "Same",
  different: "Different",
  onlyInMyTree: "Only in my tree",
  onlyOnFamilySearch: "Only on FamilySearch",
} as const satisfies Record<ComparisonStatus, string>;

/** Shows one linked person's names, sex, facts and sources side by side, in
 * my tree and in the FamilySearch download. Read-only. */
@Component({
  selector: "app-synchronize-person",
  imports: [RouterModule],
  templateUrl: "./synchronize-person.component.html",
})
export class SynchronizePersonComponent {
  readonly gedcom = input.required<GedcomResourceValue>();
  readonly xref = input.required<string>();
  readonly ancestryDatabase = computed(() => this.gedcom().gedcomDatabase);

  readonly familySearch = inject(SynchronizeService).familySearchResource;

  readonly statusWords = statusWords;

  readonly person = computed(() => {
    if (!this.familySearch.hasValue()) return undefined;
    const remote = this.familySearch.value().gedcomDatabase;
    const local = this.ancestryDatabase();
    const linked = linkFamilySearchPeople(local, remote).linked.find(
      (person) => person.localXref === this.xref(),
    );
    if (linked === undefined) return null;
    const localIndividual = local.individuals[linked.localXref];
    const remoteIndividual = remote.individuals[linked.remoteXref];
    if (localIndividual === undefined || remoteIndividual === undefined) {
      return null;
    }
    const rows = compareFamilySearchPerson(
      local,
      localIndividual,
      remote,
      remoteIndividual,
    );
    return {
      localName: labelGedcomIndividual(localIndividual),
      remoteName: labelGedcomIndividual(remoteIndividual),
      personId: linked.personId,
      url:
        externalIdentifierLink({
          id: linked.personId,
          type: familySearchPersonIdType,
        })?.url ?? "",
      rows,
      differences: rows.filter((row) => row.status !== "same").length,
    };
  });
}
