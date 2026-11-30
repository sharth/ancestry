import { Component, computed, inject, input, model } from "@angular/core";
import { FormField, form, type FormValueControl } from "@angular/forms/signals";

import type { GedcomDatabase } from "../../gedcom/gedcomDatabase";
import { IdGenerator } from "../../util/id-generator";
import { recordOptions } from "../../util/record-label";
import { GEDCOM_EDITOR } from "./gedcom-editor-interface";

@Component({
  selector: "app-input-source-xref",
  imports: [FormField],
  templateUrl: "./input-source-xref.component.html",
  styleUrl: "./input.component.css",
})
export class InputSourceXrefComponent implements FormValueControl<string> {
  readonly id = inject(IdGenerator).getId("input-source-xref");
  readonly gedcomEditor = inject(GEDCOM_EDITOR, { optional: true });

  readonly workingDatabase = input.required<GedcomDatabase>();
  readonly value = model<string>("");
  readonly form = form(this.value);

  readonly options = computed(() =>
    recordOptions(this.workingDatabase(), "SOUR"),
  );

  createNewSource() {
    if (this.gedcomEditor) {
      this.value.set(this.gedcomEditor.openNewRecord("SOUR"));
    }
  }

  focus() {
    this.form().focusBoundControl();
  }
}
