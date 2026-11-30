import { Component, computed, input, model, inject } from "@angular/core";
import { FormField, form, type FormValueControl } from "@angular/forms/signals";

import type { GedcomDatabase } from "../../gedcom/gedcomDatabase";
import { IdGenerator } from "../../util/id-generator";
import { recordOptions } from "./record-label";

@Component({
  selector: "app-input-repository-xref",
  imports: [FormField],
  templateUrl: "./input-repository-xref.component.html",
  styleUrl: "./input.component.css",
})
export class InputRepositoryXrefComponent implements FormValueControl<string> {
  readonly id = inject(IdGenerator).getId("input-repository-xref");
  readonly workingDatabase = input.required<GedcomDatabase>();

  readonly value = model<string>("");
  readonly form = form(this.value);

  readonly options = computed(() =>
    recordOptions(this.workingDatabase(), "REPO"),
  );

  focus() {
    this.form().focusBoundControl();
  }
}
