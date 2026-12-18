import { Service, inject } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { liveQuery } from "dexie";
import { from, switchMap } from "rxjs";

import {
  parseGedcomDatabase,
  type GedcomDatabase,
} from "../gedcom/gedcomDatabase";
import { parseGedcomRecords } from "../gedcom/gedcomRecord";
import { AncestryService } from "./ancestry.service";

export const FAMILYSEARCH = "familysearch";

/** A tree downloaded from FamilySearch by getmyancestors. */
export interface DownloadedTree {
  fileName: string;
  // Its header's date is when the tree was downloaded.
  gedcomDatabase: GedcomDatabase;
}

export function parseDownloadedTree(
  text: string,
): Omit<DownloadedTree, "fileName"> {
  return { gedcomDatabase: parseGedcomDatabase(parseGedcomRecords(text)) };
}

export async function loadDownloadedTree(
  fileHandle: FileSystemFileHandle,
): Promise<DownloadedTree> {
  const file = await fileHandle.getFile();
  return { fileName: file.name, ...parseDownloadedTree(await file.text()) };
}

@Service()
export class SynchronizeService {
  private readonly dexieDatabase = inject(AncestryService).dexieDatabase;

  // Undefined when no FamilySearch file has been chosen yet.
  readonly familySearchResource = rxResource({
    stream: () =>
      from(
        liveQuery(() => this.dexieDatabase.syncFiles.get(FAMILYSEARCH)),
      ).pipe(
        switchMap(async (syncFile) =>
          syncFile === undefined
            ? undefined
            : loadDownloadedTree(syncFile.fileHandle),
        ),
      ),
  });

  async setFamilySearchFile(fileHandle: FileSystemFileHandle) {
    await this.dexieDatabase.syncFiles.put({
      provider: FAMILYSEARCH,
      fileHandle,
    });
  }

  // A handle read back from IndexedDB after a page load needs the user's
  // permission again before the file can be read.
  async requestFamilySearchPermission() {
    const syncFile = await this.dexieDatabase.syncFiles.get(FAMILYSEARCH);
    await syncFile?.fileHandle.requestPermission();
    this.familySearchResource.reload();
  }
}
