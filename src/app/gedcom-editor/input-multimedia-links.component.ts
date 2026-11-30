import {
  Component,
  Injector,
  computed,
  inject,
  input,
  model,
} from "@angular/core";
import { FormField, form, type FormValueControl } from "@angular/forms/signals";

import type { GedcomDatabase } from "../../gedcom/gedcomDatabase";
import {
  multimediaLinkTitle,
  newGedcomMultimediaLink,
  type GedcomMultimediaCrop,
  type GedcomMultimediaLink,
} from "../../gedcom/gedcomMultimediaLink";
import { IdGenerator } from "../../util/id-generator";
import { focusLastEntry } from "./focus-last-entry";
import { GEDCOM_EDITOR } from "./gedcom-editor-interface";
import { InputListSectionComponent } from "./input-list-section.component";
import { InputMultimediaCropComponent } from "./input-multimedia-crop.component";
import { recordOptions } from "./record-label";

@Component({
  selector: "app-input-multimedia-links",
  templateUrl: "./input-multimedia-links.component.html",
  styleUrl: "./input.component.css",
  host: { "[class.empty-list]": "collapseWhenEmpty() && form.length === 0" },
  imports: [InputListSectionComponent, FormField, InputMultimediaCropComponent],
})
export class InputMultimediaLinksComponent implements FormValueControl<
  GedcomMultimediaLink[]
> {
  readonly id = inject(IdGenerator).getId("input-multimedia-links");
  private readonly _injector = inject(Injector);
  readonly gedcomEditor = inject(GEDCOM_EDITOR, { optional: true });

  readonly workingDatabase = input.required<GedcomDatabase>();
  /** Show only an add button, not a whole section, while the list is empty. */
  readonly collapseWhenEmpty = input(true);
  readonly value = model<GedcomMultimediaLink[]>([]);
  readonly form = form(this.value);
  readonly multimediaLinkTitle = multimediaLinkTitle;

  readonly multimediaOptions = computed(() =>
    recordOptions(this.workingDatabase(), "OBJE"),
  );

  setCrop(index: number, crop: GedcomMultimediaCrop | undefined) {
    this.value.update((multimediaLinks) =>
      multimediaLinks.map((link, i) =>
        i === index ? { ...link, crop } : link,
      ),
    );
  }

  appendMultimediaLink() {
    this.value.update((multimediaLinks) => [
      ...multimediaLinks,
      newGedcomMultimediaLink(),
    ]);
    focusLastEntry(this.form, this._injector);
  }

  removeMultimediaLink(index: number) {
    this.value.update((multimediaLinks) => multimediaLinks.toSpliced(index, 1));
  }

  createNewMultimedia(linkIndex: number) {
    if (this.gedcomEditor) {
      const xref = this.gedcomEditor.openNewRecord("OBJE");
      this.form[linkIndex]?.xref().value.set(xref);
    }
  }

  openMultimediaInSession(xref: string) {
    if (this.gedcomEditor) {
      this.gedcomEditor.openTab({ type: "OBJE", xref });
    }
  }
}
