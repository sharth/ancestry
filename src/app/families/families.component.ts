import { Component, computed, input } from "@angular/core";
import { RouterLink } from "@angular/router";

import type { GedcomResourceValue } from "../../database/ancestry.service";
import {
  labelGedcomIndividual,
  newGedcomIndividual,
} from "../../gedcom/gedcomIndividual";
import { GedcomEditorButtonComponent } from "../gedcom-editor-button/gedcom-editor-button.component";
import { IndividualLinkComponent } from "../individual-link/individual-link.component";

@Component({
  selector: "app-families",
  imports: [RouterLink, IndividualLinkComponent, GedcomEditorButtonComponent],
  templateUrl: "./families.component.html",
  styleUrl: "./families.component.css",
})
export class FamiliesComponent {
  readonly gedcom = input.required<GedcomResourceValue>();
  readonly ancestryDatabase = computed(() => this.gedcom().gedcomDatabase);

  readonly vm = computed(() => {
    const ancestryDatabase = this.ancestryDatabase();
    const name = (xref: string) => {
      const individual =
        ancestryDatabase.individuals[xref] ?? newGedcomIndividual({ xref });
      return labelGedcomIndividual(individual);
    };
    return {
      families: Object.values(ancestryDatabase.families).sort(
        (lhs, rhs) =>
          name(lhs.husbandXref).localeCompare(name(rhs.husbandXref)) ||
          name(lhs.wifeXref).localeCompare(name(rhs.wifeXref)),
      ),
    };
  });
}
