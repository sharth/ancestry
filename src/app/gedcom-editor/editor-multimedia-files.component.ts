import { Component, computed, input } from "@angular/core";

import type { GedcomDatabase } from "../../gedcom/gedcomDatabase";
import type { GedcomMultimedia } from "../../gedcom/gedcomMultimedia";

// The multimedia files that submitting the editor copies in, or stops
// linking to. Shown alongside the GEDCOM delta, since they're part of what
// submit changes.
@Component({
  selector: "app-editor-multimedia-files",
  templateUrl: "./editor-multimedia-files.component.html",
})
export class EditorMultimediaFilesComponent {
  readonly originalDatabase = input.required<GedcomDatabase>();
  readonly workingDatabase = input.required<GedcomDatabase>();

  readonly pendingMultimedias = computed(() =>
    multimediasWithPendingFile(this.workingDatabase()),
  );

  // Files a multimedia record linked to before this edit but won't after
  // it. Submit never deletes them; they're listed so it's clear they stay
  // in the data folder, and whether any other record still links to them.
  readonly unlinkedMultimediaFiles = computed<
    { xref: string; oldPath: string; stillLinkedFrom: string[] }[]
  >(() => {
    const original = this.originalDatabase().multimedias;
    const working = Object.values(this.workingDatabase().multimedias);
    return Object.values(original).flatMap((multimedia) => {
      const oldPath = multimedia.filePath;
      const updated = working.find((m) => m.xref === multimedia.xref);
      if (!oldPath || updated?.filePath === oldPath) {
        return [];
      }
      const stillLinkedFrom = working
        .filter((m) => m.filePath === oldPath)
        .map((m) => m.xref.replace(/^@(.*)@$/, "$1"));
      return [{ xref: multimedia.xref, oldPath, stillLinkedFrom }];
    });
  });
}

// Multimedia records with a pending file (see GedcomMultimedia.pendingFile)
// that submit will copy to their file path.
export function multimediasWithPendingFile(
  database: GedcomDatabase,
): (GedcomMultimedia & { pendingFile: File })[] {
  return Object.values(database.multimedias).filter(
    (multimedia): multimedia is GedcomMultimedia & { pendingFile: File } =>
      multimedia.pendingFile !== undefined,
  );
}
