import { Component, computed, input, viewChild } from "@angular/core";
import { RouterModule } from "@angular/router";

import type { GedcomResourceValue } from "../../database/ancestry.service";
import {
  labelGedcomIndividual,
  newGedcomIndividual,
} from "../../gedcom/gedcomIndividual";
import { GedcomEditorButtonComponent } from "../gedcom-editor-button/gedcom-editor-button.component";
import type { ComponentWithUnsavedChanges } from "../unsaved-changes.guard";

@Component({
  selector: "app-family",
  imports: [RouterModule, GedcomEditorButtonComponent],
  templateUrl: "./family.component.html",
  styleUrl: "./family.component.css",
})
export class FamilyComponent implements ComponentWithUnsavedChanges {
  readonly gedcom = input.required<GedcomResourceValue>();
  readonly ancestryDatabase = computed(() => this.gedcom().gedcomDatabase);
  readonly xref = input.required<string>();

  readonly gedcomEditorButton = viewChild(GedcomEditorButtonComponent);

  hasUnsavedChanges(): boolean {
    return this.gedcomEditorButton()?.hasUnsavedChanges() ?? false;
  }

  readonly vm = computed(() => {
    const ancestryDatabase = this.ancestryDatabase();
    const family = ancestryDatabase.families[this.xref()];
    if (family == undefined) {
      return undefined;
    }

    const name = (xref: string) => {
      const individual =
        ancestryDatabase.individuals[xref] ?? newGedcomIndividual({ xref });
      return labelGedcomIndividual(individual);
    };
    const title =
      [family.husbandXref, family.wifeXref]
        .filter((xref) => xref !== "")
        .map(name)
        .join(" & ") || family.xref;

    return {
      title,
    };
  });
}
