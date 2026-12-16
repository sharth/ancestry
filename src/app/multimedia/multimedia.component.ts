import { Component, computed, inject, input } from "@angular/core";
import { RouterModule } from "@angular/router";

import {
  AncestryService,
  type GedcomResourceValue,
} from "../../database/ancestry.service";
import { serializeGedcomMultimedia } from "../../gedcom/gedcomMultimedia";
import { GedcomDisplayComponent } from "../gedcom-display/gedcom-display.component";
import { GedcomEditorButtonComponent } from "../gedcom-editor-button/gedcom-editor-button.component";
import { MultimediaCitationsComponent } from "./multimedia-citations.component";
import { MultimediaPreviewComponent } from "./multimedia-preview.component";
import { MultimediaSourcesComponent } from "./multimedia-sources.component";

@Component({
  selector: "app-multimedia",
  imports: [
    RouterModule,
    GedcomEditorButtonComponent,
    MultimediaPreviewComponent,
    MultimediaCitationsComponent,
    MultimediaSourcesComponent,
    GedcomDisplayComponent,
  ],
  templateUrl: "./multimedia.component.html",
  styleUrl: "./multimedia.component.css",
})
export class MultimediaComponent {
  readonly ancestryService = inject(AncestryService);
  readonly gedcom = input.required<GedcomResourceValue>();
  readonly ancestryDatabase = computed(() => this.gedcom().gedcomDatabase);
  readonly xref = input.required<string>();

  readonly vm = computed(() => {
    const ancestryDatabase = this.ancestryDatabase();
    const multimedia = ancestryDatabase.multimedias[this.xref()];
    if (multimedia === undefined) {
      return undefined;
    }

    return {
      multimedia,
      gedcomRecord: serializeGedcomMultimedia(multimedia),
    };
  });
}
