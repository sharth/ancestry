import { Component, computed, inject, input, model } from "@angular/core";
import { FormField, form, type FormValueControl } from "@angular/forms/signals";

import type { GedcomDatabase } from "../../gedcom/gedcomDatabase";
import { displayGedcomName } from "../../gedcom/gedcomName";
import { IdGenerator } from "../../util/id-generator";
import { GEDCOM_EDITOR, type TabInformation } from "./gedcom-editor-interface";

type PickerType = Extract<
  TabInformation["type"],
  "INDI" | "SOUR" | "REPO" | "OBJE"
>;

// For each type of record the picker can link to: its placeholder, its
// default label, the noun its buttons' tooltips use, and its options.
const pickerTypes = {
  INDI: {
    placeholder: "Individuals...",
    label: "Individual",
    noun: "individual",
    options: (database) =>
      Object.values(database.individuals).map((individual) => {
        const name = individual.names.at(0);
        return {
          xref: individual.xref,
          label: name
            ? `${displayGedcomName(name)} (${individual.xref})`
            : `Unnamed Person (${individual.xref})`,
        };
      }),
  },
  SOUR: {
    placeholder: "Sources...",
    label: "Source",
    noun: "source",
    options: (database) =>
      Object.values(database.sources).map((source) => ({
        xref: source.xref,
        label: `${source.abbr || "Untitled Source"} (${source.xref})`,
      })),
  },
  REPO: {
    placeholder: "Repositories...",
    label: "Repository",
    noun: "repository",
    options: (database) =>
      Object.values(database.repositories).map((repository) => ({
        xref: repository.xref,
        label: repository.name,
      })),
  },
  OBJE: {
    placeholder: "Multimedia...",
    label: "Multimedia Record",
    noun: "multimedia record",
    options: (database) =>
      Object.values(database.multimedias).map((multimedia) => ({
        xref: multimedia.xref,
        label: multimedia.title || multimedia.xref,
      })),
  },
} as const satisfies Record<
  PickerType,
  {
    placeholder: string;
    label: string;
    noun: string;
    options: (database: GedcomDatabase) => { xref: string; label: string }[];
  }
>;

/**
 * Picks the xref of a record of one type, with buttons to create a new
 * record of that type or edit the selected one in an editor tab.
 */
@Component({
  selector: "app-input-record-xref",
  imports: [FormField],
  templateUrl: "./input-record-xref.component.html",
  styleUrl: "./input.component.css",
})
export class InputRecordXrefComponent implements FormValueControl<string> {
  readonly gedcomEditor = inject(GEDCOM_EDITOR, { optional: true });
  readonly id = inject(IdGenerator).getId("input-record-xref");

  readonly type = input.required<PickerType>();
  readonly workingDatabase = input.required<GedcomDatabase>();
  /** Overrides the type's default label, e.g. "Husband" for an individual. */
  readonly label = input<string>();

  readonly value = model<string>("");
  readonly form = form(this.value);

  readonly pickerType = computed(() => pickerTypes[this.type()]);
  readonly options = computed(() =>
    this.pickerType().options(this.workingDatabase()),
  );

  createNewRecord() {
    if (this.gedcomEditor) {
      this.value.set(this.gedcomEditor.openNewRecord(this.type()));
    }
  }

  editRecord() {
    this.gedcomEditor?.openTab({ type: this.type(), xref: this.value() });
  }

  focus() {
    this.form().focusBoundControl();
  }
}
