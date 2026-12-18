import {
  Component,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from "@angular/core";
import { RouterModule } from "@angular/router";

import {
  AncestryService,
  type GedcomResourceValue,
} from "../../database/ancestry.service";
import { SynchronizeService } from "../../database/synchronize.service";
import type { GedcomDatabase } from "../../gedcom/gedcomDatabase";
import {
  labelGedcomIndividual,
  newGedcomIndividual,
} from "../../gedcom/gedcomIndividual";
import {
  externalIdentifierLink,
  familySearchPersonIdType,
} from "../../util/external-identifier-link";
import { familySearchPersonIds } from "../../util/familysearch-person-ids";
import { GedcomEditorDialogComponent } from "../gedcom-editor-dialog/gedcom-editor-dialog.component";
import type { TabInformation } from "../gedcom-editor/gedcom-editor-interface";
import {
  findMultipleFamilySearchIds,
  MultipleFamilySearchIdsComponent,
} from "../validation/multiple-familysearch-ids.component";
import { compareFamilySearchPerson } from "./familysearch-compare";
import {
  applyLinkSuggestions,
  linkFamilySearchPeople,
  replaceFamilySearchId,
  type Relation,
  type RelativeMatch,
} from "./familysearch-link";

function familySearchUrl(personId: string): string {
  return (
    externalIdentifierLink({ id: personId, type: familySearchPersonIdType })
      ?.url ?? ""
  );
}

const relationWords = {
  parent: { M: "Father", F: "Mother", other: "Parent" },
  spouse: { M: "Husband", F: "Wife", other: "Spouse" },
  child: { M: "Son", F: "Daughter", other: "Child" },
} as const satisfies Record<Relation, unknown>;

function labelGedcomIndividualByXref(
  database: GedcomDatabase,
  xref: string,
): string {
  const individual =
    database.individuals[xref] ?? newGedcomIndividual({ xref });
  return labelGedcomIndividual(individual);
}

// E.g. "Father", from whichever side has the person's sex.
function relationWord(
  relation: Relation,
  ...individuals: { sex: { sex: string } }[]
): string {
  const sex = individuals
    .map((individual) => individual.sex.sex.toUpperCase())
    .find((sex) => sex === "M" || sex === "F");
  const words = relationWords[relation];
  return sex === "M" ? words.M : sex === "F" ? words.F : words.other;
}

/** Links the local tree to a FamilySearch download from getmyancestors. For
 * each person already linked by a FamilySearch EXID, shows their family on
 * both sides and suggests EXIDs for relatives who look like the same
 * person. */
@Component({
  selector: "app-synchronize",
  imports: [
    GedcomEditorDialogComponent,
    MultipleFamilySearchIdsComponent,
    RouterModule,
  ],
  templateUrl: "./synchronize.component.html",
})
export class SynchronizeComponent {
  readonly gedcom = input.required<GedcomResourceValue>();
  readonly ancestryDatabase = computed(() => this.gedcom().gedcomDatabase);

  private readonly ancestryService = inject(AncestryService);
  private readonly synchronizeService = inject(SynchronizeService);
  readonly familySearch = this.synchronizeService.familySearchResource;

  readonly editDialog = viewChild.required(GedcomEditorDialogComponent);
  // What the editor dialog shows: the tree with a suggested EXID added.
  readonly reviewing = signal<
    { database: GedcomDatabase; tabs: TabInformation[] } | undefined
  >(undefined);

  readonly multipleIdsCount = computed(
    () => findMultipleFamilySearchIds(this.ancestryDatabase()).length,
  );

  private readonly remote = computed(() =>
    this.familySearch.hasValue()
      ? this.familySearch.value().gedcomDatabase
      : undefined,
  );

  private readonly links = computed(() => {
    const remote = this.remote();
    return remote === undefined
      ? undefined
      : linkFamilySearchPeople(this.ancestryDatabase(), remote);
  });

  readonly people = computed(() => {
    const links = this.links();
    const remote = this.remote();
    if (links === undefined || remote === undefined) return undefined;
    const local = this.ancestryDatabase();
    const localPerson = (xref: string) => ({
      xref,
      name: labelGedcomIndividualByXref(local, xref),
    });
    const remotePerson = (xref: string, personId: string) => ({
      name: labelGedcomIndividualByXref(remote, xref),
      personId,
      url: familySearchUrl(personId),
    });
    const remoteById = new Map(
      Object.values(remote.individuals).flatMap((individual) =>
        familySearchPersonIds(individual).map(
          (personId) => [personId, individual.xref] as const,
        ),
      ),
    );
    const relative = (match: RelativeMatch) => {
      const localIndividual =
        "localXref" in match && match.localXref !== undefined
          ? local.individuals[match.localXref]
          : undefined;
      const remoteIndividual =
        "remoteXref" in match
          ? remote.individuals[match.remoteXref]
          : undefined;
      return {
        match,
        relation: relationWord(
          match.relation,
          ...[localIndividual, remoteIndividual].filter((i) => i !== undefined),
        ),
        local:
          match.localXref === undefined
            ? undefined
            : localPerson(match.localXref),
        remote:
          "remoteXref" in match
            ? remotePerson(match.remoteXref, match.personId)
            : undefined,
        // For a relative whose FamilySearch id is someone else there: who
        // that id is in the download, if anyone, and who it should be.
        localIds:
          match.status === "linkedElsewhere"
            ? match.personIds.map((personId) => {
                const remoteXref = remoteById.get(personId);
                return {
                  personId,
                  name:
                    remoteXref === undefined
                      ? undefined
                      : labelGedcomIndividualByXref(remote, remoteXref),
                  url: familySearchUrl(personId),
                };
              })
            : [],
        replacement:
          match.status === "linkedElsewhere" && match.replacement
            ? remotePerson(
                match.replacement.remoteXref,
                match.replacement.personId,
              )
            : undefined,
      };
    };

    const cards = links.linked
      .filter((person) =>
        person.relatives.some((match) => match.status !== "linked"),
      )
      .map((person) => ({
        local: localPerson(person.localXref),
        remote: remotePerson(person.remoteXref, person.personId),
        relatives: person.relatives.map(relative),
      }))
      .sort((a, b) => a.local.name.localeCompare(b.local.name));

    const linkedPeople = links.linked
      .map((person) => {
        const localIndividual = local.individuals[person.localXref];
        const remoteIndividual = remote.individuals[person.remoteXref];
        const differences =
          localIndividual === undefined || remoteIndividual === undefined
            ? 0
            : compareFamilySearchPerson(
                local,
                localIndividual,
                remote,
                remoteIndividual,
              ).filter((row) => row.status !== "same").length;
        return {
          local: localPerson(person.localXref),
          remote: remotePerson(person.remoteXref, person.personId),
          differences,
        };
      })
      .sort((a, b) => a.local.name.localeCompare(b.local.name));

    return {
      linkedPeople,
      linkedCount: links.linked.length,
      completeCount: links.linked.length - cards.length,
      cards,
      notInDownload: links.notInDownload
        .map((person) => ({
          ...localPerson(person.localXref),
          personId: person.personId,
          url: familySearchUrl(person.personId),
        }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    };
  });

  // Opens the editor on the relative with the suggested EXID already added,
  // to check before saving.
  async review(localXref: string, personId: string) {
    this.reviewing.set({
      database: applyLinkSuggestions(this.ancestryDatabase(), [
        { localXref, personId },
      ]),
      tabs: [{ type: "INDI", xref: localXref }],
    });
    await this.editDialog().showModal();
  }

  // Opens the editor on the relative with their FamilySearch id already
  // replaced, to check before saving.
  async reviewReplacement(localXref: string, personId: string) {
    this.reviewing.set({
      database: replaceFamilySearchId(
        this.ancestryDatabase(),
        localXref,
        personId,
      ),
      tabs: [{ type: "INDI", xref: localXref }],
    });
    await this.editDialog().showModal();
  }

  async replaceExid(localXref: string, personId: string) {
    await this.save(
      replaceFamilySearchId(this.ancestryDatabase(), localXref, personId),
    );
  }

  async addExid(localXref: string, personId: string) {
    await this.save(
      applyLinkSuggestions(this.ancestryDatabase(), [{ localXref, personId }]),
    );
  }

  private async save(database: GedcomDatabase) {
    const granted = await this.ancestryService.requestWritePermission();
    if (!granted) return;
    await this.ancestryService.updateGedcomDatabase(database);
  }

  async chooseFamilySearchFile() {
    try {
      const [fileHandle] = await window.showOpenFilePicker({
        types: [{ description: "Gedcom", accept: { "text/plain": [".ged"] } }],
      });
      await this.synchronizeService.setFamilySearchFile(fileHandle);
    } catch (err) {
      console.error(err);
    }
  }

  async grantAccess() {
    try {
      await this.synchronizeService.requestFamilySearchPermission();
    } catch (err) {
      console.error(err);
    }
  }
}
