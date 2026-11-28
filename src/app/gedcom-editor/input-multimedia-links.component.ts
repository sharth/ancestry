import {
  Component,
  Injector,
  ViewChildren,
  afterNextRender,
  computed,
  inject,
  input,
  model,
  type ElementRef,
  type QueryList,
} from "@angular/core";
import { FormField, form, type FormValueControl } from "@angular/forms/signals";
import { RouterModule } from "@angular/router";

import type { GedcomDatabase } from "../../gedcom/gedcomDatabase";
import {
  multimediaLinkTitle,
  newGedcomMultimediaLink,
  type GedcomMultimediaCrop,
  type GedcomMultimediaLink,
} from "../../gedcom/gedcomMultimediaLink";
import { IdGenerator } from "../../util/id-generator";
import { GEDCOM_EDITOR } from "./gedcom-editor-interface";
import { InputMultimediaCropComponent } from "./input-multimedia-crop.component";

@Component({
  selector: "app-input-multimedia-links",
  templateUrl: "./input-multimedia-links.component.html",
  styleUrl: "./input.component.css",
  host: { "[class.empty-list]": "collapseWhenEmpty() && form.length === 0" },
  imports: [RouterModule, FormField, InputMultimediaCropComponent],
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

  readonly multimedias = computed(() =>
    Object.values(this.workingDatabase().multimedias),
  );

  setCrop(index: number, crop: GedcomMultimediaCrop | undefined) {
    this.value.update((multimediaLinks) =>
      multimediaLinks.map((link, i) =>
        i === index ? { ...link, crop } : link,
      ),
    );
  }

  @ViewChildren("focusTarget") private focusTargets!: QueryList<
    ElementRef<HTMLElement>
  >;

  appendMultimediaLink() {
    this.value.update((multimediaLinks) => [
      ...multimediaLinks,
      newGedcomMultimediaLink(),
    ]);
    afterNextRender(
      {
        read: () => {
          this.focusTargets.last.nativeElement.focus();
        },
      },
      { injector: this._injector },
    );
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
