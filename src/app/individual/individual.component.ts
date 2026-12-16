import { Component, computed, input, viewChild } from "@angular/core";
import { RouterModule } from "@angular/router";

import type { GedcomResourceValue } from "../../database/ancestry.service";
import { labelGedcomIndividual } from "../../gedcom/gedcomIndividual";
import { externalIdentifierLink } from "../../util/external-identifier-link";
import { describeRelationship } from "../../util/relationship";
import { GedcomEditorButtonComponent } from "../gedcom-editor-button/gedcom-editor-button.component";
import type { ComponentWithUnsavedChanges } from "../unsaved-changes.guard";

@Component({
  selector: "app-individual",
  imports: [GedcomEditorButtonComponent, RouterModule],
  templateUrl: "./individual.component.html",
  styleUrl: "./individual.component.css",
})
export class IndividualComponent implements ComponentWithUnsavedChanges {
  readonly xref = input.required<string>();
  readonly gedcom = input.required<GedcomResourceValue>();
  readonly ancestryDatabase = computed(() => this.gedcom().gedcomDatabase);

  readonly gedcomEditorButton = viewChild(GedcomEditorButtonComponent);

  hasUnsavedChanges(): boolean {
    return this.gedcomEditorButton()?.hasUnsavedChanges() ?? false;
  }

  readonly vm = computed(() => {
    const ancestryDatabase = this.ancestryDatabase();
    const individual = ancestryDatabase.individuals[this.xref()];
    if (individual === undefined) {
      return undefined;
    }
    const rootXref = this.gedcom().rootIndividualXref;
    const root =
      rootXref === undefined
        ? undefined
        : ancestryDatabase.individuals[rootXref];
    return {
      individual,
      name: labelGedcomIndividual(individual),
      root:
        root === undefined
          ? undefined
          : {
              xref: root.xref,
              name: labelGedcomIndividual(root),
              relationship: capitalize(
                describeRelationship(
                  ancestryDatabase,
                  root.xref,
                  individual.xref,
                ),
              ),
            },
      sex: individual.sex.sex || "Unknown",
      externalIdentifiers: individual.externalIdentifiers.map(
        (externalIdentifier) => ({
          ...externalIdentifier,
          link: externalIdentifierLink(externalIdentifier),
        }),
      ),
    };
  });
}

function capitalize(text: string | undefined): string | undefined {
  return text === undefined
    ? undefined
    : text.charAt(0).toUpperCase() + text.slice(1);
}
