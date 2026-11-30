import { Component, input, model, inject } from "@angular/core";
import { FormField, form, type FormValueControl } from "@angular/forms/signals";

import { newGedcomNote, type GedcomNote } from "../../gedcom/gedcomNote";
import { IdGenerator } from "../../util/id-generator";
import { InputListSectionComponent } from "./input-list-section.component";

@Component({
  selector: "app-input-notes",
  imports: [InputListSectionComponent, FormField],
  templateUrl: "./input-notes.component.html",
  styleUrl: "./input.component.css",
  host: { "[class.empty-list]": "collapseWhenEmpty() && form.length === 0" },
})
export class InputNotesComponent implements FormValueControl<GedcomNote[]> {
  readonly id = inject(IdGenerator).getId("input-notes");
  /** Show only an add button, not a whole section, while the list is empty. */
  readonly collapseWhenEmpty = input(true);
  readonly value = model<GedcomNote[]>([]);
  readonly form = form(this.value);

  appendNote() {
    this.value.update((notes) => [...notes, newGedcomNote()]);
  }

  removeNote(index: number) {
    this.value.update((notes) => notes.toSpliced(index, 1));
  }
}
