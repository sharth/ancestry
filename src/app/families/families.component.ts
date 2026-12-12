import { Component, computed, input, viewChild } from "@angular/core";
import { RouterLink } from "@angular/router";

import type { GedcomResourceValue } from "../../database/ancestry.service";
import type { GedcomFamily } from "../../gedcom/gedcomFamily";
import { fullname } from "../../gedcom/gedcomIndividual";
import { GedcomEditorButtonComponent } from "../gedcom-editor-button/gedcom-editor-button.component";
import { IndividualLinkComponent } from "../individual-link/individual-link.component";
import {
  SortableTableComponent,
  type SortableColumn,
} from "../sortable-table/sortable-table.component";
import type { ComponentWithUnsavedChanges } from "../unsaved-changes.guard";

@Component({
  selector: "app-families",
  imports: [
    RouterLink,
    IndividualLinkComponent,
    GedcomEditorButtonComponent,
    SortableTableComponent,
  ],
  templateUrl: "./families.component.html",
  styleUrl: "./families.component.css",
})
export class FamiliesComponent implements ComponentWithUnsavedChanges {
  readonly gedcom = input.required<GedcomResourceValue>();
  readonly ancestryDatabase = computed(() => this.gedcom().gedcomDatabase);

  readonly gedcomEditorButton = viewChild(GedcomEditorButtonComponent);

  hasUnsavedChanges(): boolean {
    return this.gedcomEditorButton()?.hasUnsavedChanges() ?? false;
  }

  readonly families = computed(() =>
    Object.values(this.ancestryDatabase().families),
  );

  readonly columns = computed((): SortableColumn<GedcomFamily>[] => {
    const individuals = this.ancestryDatabase().individuals;
    const name = (xref: string) => {
      const individual = individuals[xref];
      return individual ? fullname(individual) : xref;
    };
    return [
      { header: "Family", sortKey: (family) => family.xref },
      { header: "Husband", sortKey: (family) => name(family.husbandXref) },
      { header: "Wife", sortKey: (family) => name(family.wifeXref) },
      { header: "Children", sortKey: (family) => family.childXrefs.length },
    ];
  });

  readonly familyXref = (family: GedcomFamily) => family.xref;
}
