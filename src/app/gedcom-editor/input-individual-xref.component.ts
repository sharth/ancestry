import { Component, computed, inject, input, model } from "@angular/core";
import { FormField, form, type FormValueControl } from "@angular/forms/signals";

import type { GedcomDatabase } from "../../gedcom/gedcomDatabase";
import { IdGenerator } from "../../util/id-generator";
import { recordOptions } from "../../util/record-label";
import { GEDCOM_EDITOR } from "./gedcom-editor-interface";

@Component({
  selector: "app-input-individual-xref",
  imports: [FormField],
  templateUrl: "./input-individual-xref.component.html",
  styleUrl: "./input.component.css",
})
export class InputIndividualXrefComponent implements FormValueControl<string> {
  readonly gedcomEditor = inject(GEDCOM_EDITOR, { optional: true });
  readonly id = inject(IdGenerator).getId("input-individual-xref");

  readonly workingDatabase = input.required<GedcomDatabase>();
  readonly label = input<string>("Individual");

  readonly value = model<string>("");
  readonly form = form(this.value);

  readonly options = computed(() =>
    recordOptions(this.workingDatabase(), "INDI"),
  );

  createNewIndividual() {
    if (this.gedcomEditor) {
      this.value.set(this.gedcomEditor.openNewRecord("INDI"));
    }
  }

  public focus() {
    this.form().focusBoundControl();
  }
}
