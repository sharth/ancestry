import { Component, Injector, inject, input, model } from "@angular/core";
import { FormField, form, type FormValueControl } from "@angular/forms/signals";

import type { GedcomDatabase } from "../../gedcom/gedcomDatabase";
import { newGedcomName, type GedcomName } from "../../gedcom/gedcomName";
import { IdGenerator } from "../../util/id-generator";
import { focusLastEntry } from "./focus-last-entry";
import { InputListSectionComponent } from "./input-list-section.component";
import { InputSourceCitationsComponent } from "./input-source-citations.component";

@Component({
  selector: "app-input-individual-names",
  imports: [
    InputListSectionComponent,
    FormField,
    InputSourceCitationsComponent,
  ],
  templateUrl: "./input-individual-names.component.html",
  styleUrl: "./input.component.css",
})
export class InputIndividualNamesComponent implements FormValueControl<
  GedcomName[]
> {
  readonly id = inject(IdGenerator).getId("input-individual-names");
  private readonly _injector = inject(Injector);

  readonly workingDatabase = input.required<GedcomDatabase>();

  readonly value = model<GedcomName[]>([]);
  readonly form = form(this.value);

  appendName() {
    this.value.update((names) => [...names, newGedcomName()]);
    focusLastEntry(this.form, this._injector);
  }

  removeName(index: number) {
    this.value.update((names) => names.toSpliced(index, 1));
  }
}
