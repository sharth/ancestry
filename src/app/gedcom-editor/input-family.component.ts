import { Component, computed, input, model } from "@angular/core";
import { FormField, form, type FormValueControl } from "@angular/forms/signals";
import { produce } from "immer";

import {
  newGedcomDatabase,
  type GedcomDatabase,
} from "../../gedcom/gedcomDatabase";
import type { GedcomFamily } from "../../gedcom/gedcomFamily";
import {
  familyMembers,
  familyMembersNotIn,
  linkFamilyMembers,
} from "./family-members";
import { InputFamilyChildrenComponent } from "./input-family-children.component";
import { InputFamilyFactsComponent } from "./input-family-facts.component";
import { InputIndividualXrefComponent } from "./input-individual-xref.component";
import { InputSourceCitationsComponent } from "./input-source-citations.component";

type FamilyMemberXrefs = Pick<
  GedcomFamily,
  "husbandXref" | "wifeXref" | "childXrefs"
>;

// Edits one family, but its value is the whole database: the family owns
// membership, so changing HUSB/WIFE/CHIL also changes the members'
// FAMS/FAMC, and both sides are written together.
@Component({
  selector: "app-input-family",
  imports: [
    FormField,
    InputIndividualXrefComponent,
    InputFamilyChildrenComponent,
    InputFamilyFactsComponent,
    InputSourceCitationsComponent,
  ],
  templateUrl: "./input-family.component.html",
  styleUrl: "./input.component.css",
})
export class InputFamilyComponent implements FormValueControl<GedcomDatabase> {
  readonly xref = input.required<string>();
  readonly value = model<GedcomDatabase>(newGedcomDatabase());
  readonly form = form(this.value);

  readonly family = computed(() => this.value().families[this.xref()]);
  readonly familyForm = computed(() => this.form.families[this.xref()]);

  updateFamilyMembers(members: Partial<FamilyMemberXrefs>) {
    const familyXref = this.xref();
    this.value.update(
      produce((draft) => {
        const family = draft.families[familyXref];
        if (!family) return;
        const before = familyMembers(family);
        Object.assign(family, members);
        const after = familyMembers(family);
        const individual = (xref: string) => draft.individuals[xref];
        // Only touch members that changed, so the others' FAMS/FAMC keep
        // their order.
        linkFamilyMembers(
          individual,
          familyXref,
          familyMembersNotIn(before, after),
          false,
        );
        linkFamilyMembers(
          individual,
          familyXref,
          familyMembersNotIn(after, before),
          true,
        );
      }),
    );
  }
}
