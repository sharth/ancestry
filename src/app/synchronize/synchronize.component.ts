import { Component, computed, inject, input, viewChild } from "@angular/core";
import { RouterModule } from "@angular/router";

import type { GedcomResourceValue } from "../../database/ancestry.service";
import { SynchronizeService } from "../../database/synchronize.service";
import type { GedcomDatabase } from "../../gedcom/gedcomDatabase";
import { fullname } from "../../gedcom/gedcomIndividual";
import {
  externalIdentifierLink,
  familySearchPersonIdType,
} from "../../util/external-identifier-link";
import type { ComponentWithUnsavedChanges } from "../unsaved-changes.guard";
import {
  ValidationTableComponent,
  type ValidationRow,
} from "../validation/validation-table.component";
import {
  applyLinkSuggestions,
  linkFamilySearchPeople,
  type Reached,
} from "./familysearch-link";

function familySearchUrl(personId: string): string {
  return (
    externalIdentifierLink({ id: personId, type: familySearchPersonIdType })
      ?.url ?? ""
  );
}

const relationWords = {
  parent: { M: "Father", F: "Mother", other: "Parent" },
  spouse: { M: "Husband", F: "Wife", other: "Spouse" },
  child: { M: "Son", F: "Daughter", other: "Child" },
};

function nameOf(database: GedcomDatabase, xref: string): string {
  const individual = database.individuals[xref];
  return (individual && fullname(individual)) || xref;
}

// E.g. "Father of John Doe". `database` holds the person; the person they
// were reached from is always in `local`.
function describe(
  database: GedcomDatabase,
  xref: string,
  reached: Reached,
  local: GedcomDatabase,
): string {
  const sex = database.individuals[xref]?.sex.sex.toUpperCase();
  const words = relationWords[reached.relation];
  const word = sex === "M" ? words.M : sex === "F" ? words.F : words.other;
  return `${word} of ${nameOf(local, reached.ofXref)}`;
}

/** Links the local tree to a FamilySearch download from getmyancestors:
 * suggests FamilySearch EXIDs for relatives of people already linked, and
 * lists who is on only one side. */
@Component({
  selector: "app-synchronize",
  imports: [RouterModule, ValidationTableComponent],
  templateUrl: "./synchronize.component.html",
})
export class SynchronizeComponent implements ComponentWithUnsavedChanges {
  readonly gedcom = input.required<GedcomResourceValue>();
  readonly ancestryDatabase = computed(() => this.gedcom().gedcomDatabase);

  private readonly synchronizeService = inject(SynchronizeService);
  readonly familySearch = this.synchronizeService.familySearchResource;

  readonly table = viewChild(ValidationTableComponent);

  private readonly remote = computed(() =>
    this.familySearch.hasValue()
      ? this.familySearch.value().gedcomDatabase
      : undefined,
  );

  private readonly links = computed(() => {
    const remote = this.remote();
    return remote === undefined
      ? undefined
      : linkFamilySearchPeople(this.ancestryDatabase(), remote);
  });

  readonly people = computed(() => {
    const links = this.links();
    const remote = this.remote();
    if (links === undefined || remote === undefined) return undefined;
    const local = this.ancestryDatabase();
    const byName = (a: { name: string }, b: { name: string }) =>
      a.name.localeCompare(b.name);

    return {
      linkedCount: links.linked.length,
      suggestions: links.suggestions.map((suggestion) => ({
        key: `${suggestion.localXref} ${suggestion.personId}`,
        xref: suggestion.localXref,
        name: nameOf(local, suggestion.localXref),
        remoteName: nameOf(remote, suggestion.remoteXref),
        personId: suggestion.personId,
        url: familySearchUrl(suggestion.personId),
        reached: describe(local, suggestion.localXref, suggestion, local),
        fixedDatabase: applyLinkSuggestions(local, [suggestion]),
        editorTabs: [{ type: "INDI" as const, xref: suggestion.localXref }],
      })) satisfies ValidationRow[],
      onlyOnFamilySearch: links.onlyOnFamilySearch
        .map((person) => ({
          personId: person.personId,
          name: nameOf(remote, person.remoteXref),
          url: familySearchUrl(person.personId),
          reached: person.reached
            ? describe(remote, person.remoteXref, person.reached, local)
            : "",
        }))
        .sort(byName),
      onlyInMyTree: links.onlyInMyTree
        .map((person) => ({
          xref: person.localXref,
          name: nameOf(local, person.localXref),
          reached: describe(local, person.localXref, person, local),
        }))
        .sort(byName),
      notInDownload: links.notInDownload
        .map((person) => ({
          xref: person.localXref,
          name: nameOf(local, person.localXref),
          personId: person.personId,
          url: familySearchUrl(person.personId),
        }))
        .sort(byName),
    };
  });

  readonly fixAll = () =>
    applyLinkSuggestions(
      this.ancestryDatabase(),
      this.links()?.suggestions ?? [],
    );

  hasUnsavedChanges(): boolean {
    return this.table()?.hasUnsavedChanges() ?? false;
  }

  async chooseFamilySearchFile() {
    try {
      const [fileHandle] = await window.showOpenFilePicker({
        types: [{ description: "Gedcom", accept: { "text/plain": [".ged"] } }],
      });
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
