import { Service, inject } from "@angular/core";
import { rxResource } from "@angular/core/rxjs-interop";
import { liveQuery } from "dexie";
import { from, switchMap } from "rxjs";

import {
  parseGedcomDatabase,
  type GedcomDatabase,
} from "../gedcom/gedcomDatabase";
import {
  newGedcomRecord,
  parseGedcomRecords,
  type GedcomRecord,
} from "../gedcom/gedcomRecord";
import { AncestryService } from "./ancestry.service";

export const FAMILYSEARCH = "familysearch";

/** A tree downloaded from FamilySearch by getmyancestors. */
export interface DownloadedTree {
  fileName: string;
  // HEAD.DATE: when the tree was downloaded, e.g. "02 Dec 2026".
  downloadDate: string;
  gedcomDatabase: GedcomDatabase;
}

// getmyancestors writes names only as `1 NAME Given /Surname/`, but the
// parser reads a name from its GIVN and SURN parts, so add them.
function addNameParts(record: GedcomRecord): GedcomRecord {
  if (
    record.tag !== "NAME" ||
    record.children.some(
      (child) => child.tag === "GIVN" || child.tag === "SURN",
    )
  ) {
    return { ...record, children: record.children.map(addNameParts) };
  }
  const match = /^([^/]*)(?:\/([^/]*)\/)?(.*)$/.exec(record.value);
  const parts = (
    [
      ["GIVN", match?.[1]],
      ["SURN", match?.[2]],
      ["NSFX", match?.[3]],
    ] as const
  ).flatMap(([tag, value]) =>
    value?.trim() ? [newGedcomRecord({ tag, value: value.trim() })] : [],
  );
  return { ...record, children: [...parts, ...record.children] };
}

export function parseDownloadedTree(
  text: string,
): Omit<DownloadedTree, "fileName"> {
  const gedcomRecords = parseGedcomRecords(text).map(addNameParts);
  const downloadDate =
    gedcomRecords
      .find((record) => record.tag === "HEAD")
      ?.children.find((record) => record.tag === "DATE")?.value ?? "";
  return {
    downloadDate,
    gedcomDatabase: parseGedcomDatabase(gedcomRecords),
  };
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
