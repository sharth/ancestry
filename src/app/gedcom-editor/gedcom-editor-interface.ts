import { InjectionToken } from "@angular/core";

export interface TabInformation {
  type: "INDI" | "SOUR" | "FAM" | "REPO" | "OBJE" | "SUBM";
  xref: string;
}

export interface GedcomEditorInterface {
  /** Creates an empty record of this type, opens its tab, and returns its xref. */
  openNewRecord(type: TabInformation["type"]): string;
  openTab(tabInformation: TabInformation): void;
}

export const GEDCOM_EDITOR = new InjectionToken<GedcomEditorInterface>(
  "GedcomEditor",
);
