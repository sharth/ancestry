import { Component, computed, inject, input, signal } from "@angular/core";
import { RouterModule } from "@angular/router";

import type { GedcomResourceValue } from "../../database/ancestry.service";
import { SynchronizeService } from "../../database/synchronize.service";
import { fullname } from "../../gedcom/gedcomIndividual";
import {
  externalIdentifierLink,
  familySearchPersonIdType,
} from "../../util/external-identifier-link";
import {
  comparePerson,
  countDifferences,
  matchFamilySearchPeople,
  type ComparisonStatus,
} from "./familysearch-compare";

function familySearchUrl(personId: string): string {
  return (
    externalIdentifierLink({ id: personId, type: familySearchPersonIdType })
      ?.url ?? ""
  );
}

/** Compares the local tree with a FamilySearch download from getmyancestors:
 * who is linked by EXID, and how each linked person differs. Read-only. */
@Component({
  selector: "app-synchronize",
  imports: [RouterModule],
  templateUrl: "./synchronize.component.html",
})
export class SynchronizeComponent {
  readonly gedcom = input.required<GedcomResourceValue>();
  readonly ancestryDatabase = computed(() => this.gedcom().gedcomDatabase);

  private readonly synchronizeService = inject(SynchronizeService);
  readonly familySearch = this.synchronizeService.familySearchResource;

  readonly selectedPersonId = signal<string | undefined>(undefined);

  readonly statusLabels: Record<ComparisonStatus, string> = {
    same: "Same",
    different: "Different",
    mine: "Only in my tree",
    theirs: "Only on FamilySearch",
  };

  readonly people = computed(() => {
    const tree = this.familySearch.hasValue()
      ? this.familySearch.value()
      : undefined;
    if (tree === undefined) return undefined;
    const local = this.ancestryDatabase();
    const remote = tree.gedcomDatabase;
    const match = matchFamilySearchPeople(local, remote);
    const byName = (a: { name: string }, b: { name: string }) =>
      a.name.localeCompare(b.name);

    return {
      linked: match.linked
        .map((person) => {
          const rows = comparePerson(
            local,
            person.local,
            remote,
            person.remote,
          );
          return {
            personId: person.personId,
            xref: person.local.xref,
            name: fullname(person.local) || person.local.xref,
            url: familySearchUrl(person.personId),
            rows,
            differences: countDifferences(rows),
          };
        })
        .sort(byName),
      onlyOnFamilySearch: match.onlyOnFamilySearch
        .map((person) => ({
          personId: person.personId,
          name: fullname(person.remote) || person.personId,
          url: familySearchUrl(person.personId),
        }))
        .sort(byName),
      notInDownload: match.notInDownload
        .map((person) => ({
          personId: person.personId,
          xref: person.local.xref,
          name: fullname(person.local) || person.local.xref,
          url: familySearchUrl(person.personId),
        }))
        .sort(byName),
    };
  });

  toggleComparison(personId: string) {
    this.selectedPersonId.update((selected) =>
      selected === personId ? undefined : personId,
    );
  }

  async chooseFamilySearchFile() {
    try {
      const [fileHandle] = await window.showOpenFilePicker({
        types: [{ description: "Gedcom", accept: { "text/plain": [".ged"] } }],
      });
      this.selectedPersonId.set(undefined);
      await this.synchronizeService.setFamilySearchFile(fileHandle);
    } catch (err) {
      console.error(err);
    }
  }

  async grantAccess() {
    try {
      await this.synchronizeService.requestFamilySearchPermission();
    } catch (err) {
      console.error(err);
    }
  }
}
