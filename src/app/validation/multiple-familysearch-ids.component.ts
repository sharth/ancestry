import { Component, computed, input, signal, viewChild } from "@angular/core";
import { RouterModule } from "@angular/router";

import type { GedcomResourceValue } from "../../database/ancestry.service";
import type { GedcomDatabase } from "../../gedcom/gedcomDatabase";
import {
  labelGedcomIndividual,
  type GedcomIndividual,
} from "../../gedcom/gedcomIndividual";
import {
  externalIdentifierLink,
  familySearchPersonIdType,
} from "../../util/external-identifier-link";
import { familySearchPersonIds } from "../../util/familysearch-person-ids";
import { GedcomEditorDialogComponent } from "../gedcom-editor-dialog/gedcom-editor-dialog.component";
import type { ComponentWithUnsavedChanges } from "../unsaved-changes.guard";

/** The individuals with more than one FamilySearch id, across their
 * FamilySearch EXIDs and `_FSFTID`s. */
export function findMultipleFamilySearchIds(
  database: GedcomDatabase,
): { individual: GedcomIndividual; personIds: string[] }[] {
  return Object.values(database.individuals).flatMap((individual) => {
    const personIds = familySearchPersonIds(individual);
    return personIds.length > 1 ? [{ individual, personIds }] : [];
  });
}

/** Lists the individuals with more than one FamilySearch id. Which one is
 * right is the user's call, so this suggests no fix: it opens the editor on
 * the individual, and changes nothing until they save. */
@Component({
  selector: "app-multiple-familysearch-ids",
  imports: [GedcomEditorDialogComponent, RouterModule],
  templateUrl: "./multiple-familysearch-ids.component.html",
})
export class MultipleFamilySearchIdsComponent implements ComponentWithUnsavedChanges {
  readonly gedcom = input.required<GedcomResourceValue>();
  readonly ancestryDatabase = computed(() => this.gedcom().gedcomDatabase);

  readonly editDialog = viewChild.required(GedcomEditorDialogComponent);
  // The individual open in the editor dialog.
  readonly editing = signal("");

  readonly rows = computed(() =>
    findMultipleFamilySearchIds(this.ancestryDatabase()).map(
      ({ individual, personIds }) => ({
        xref: individual.xref,
        name: labelGedcomIndividual(individual),
        ids: personIds.map((id) => ({
          id,
          url:
            externalIdentifierLink({ id, type: familySearchPersonIdType })
              ?.url ?? "",
        })),
      }),
    ),
  );

  async openEditor(xref: string) {
    this.editing.set(xref);
    await this.editDialog().showModal();
  }

  hasUnsavedChanges(): boolean {
    return this.editDialog().hasUnsavedChanges();
  }
}
