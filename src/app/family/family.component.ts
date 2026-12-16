import { Component, computed, input } from "@angular/core";
import { RouterModule } from "@angular/router";

import type { GedcomResourceValue } from "../../database/ancestry.service";
import {
  labelGedcomIndividual,
  newGedcomIndividual,
} from "../../gedcom/gedcomIndividual";
import { GedcomEditorButtonComponent } from "../gedcom-editor-button/gedcom-editor-button.component";

@Component({
  selector: "app-family",
  imports: [RouterModule, GedcomEditorButtonComponent],
  templateUrl: "./family.component.html",
  styleUrl: "./family.component.css",
})
export class FamilyComponent {
  readonly gedcom = input.required<GedcomResourceValue>();
  readonly ancestryDatabase = computed(() => this.gedcom().gedcomDatabase);
  readonly xref = input.required<string>();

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
