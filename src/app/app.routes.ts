import type { ActivatedRouteSnapshot, Routes } from "@angular/router";

import {
  ancestryDatabaseGuard,
  gedcomResources,
} from "../database/ancestry.service";
import { FamiliesComponent } from "./families/families.component";
import { FamilyFactsComponent } from "./family/family-facts.component";
import { FamilyGedcomComponent } from "./family/family-gedcom.component";
import { FamilySourcesComponent } from "./family/family-sources.component";
import { FamilyComponent } from "./family/family.component";
import { IndexComponent } from "./index/index.component";
import { IndividualAncestorsComponent } from "./individual/individual-ancestors.component";
import { IndividualFactsComponent } from "./individual/individual-facts.component";
import { IndividualGedcomComponent } from "./individual/individual-gedcom.component";
import { IndividualSourcesComponent } from "./individual/individual-sources.component";
import { IndividualComponent } from "./individual/individual.component";
import { IndividualsComponent } from "./individuals/individuals.component";
import { MultimediaComponent } from "./multimedia/multimedia.component";
import { MultimediasComponent } from "./multimedias/multimedias.component";
import { PageNotFoundComponent } from "./page-not-found/page-not-found.component";
import { PlaceComponent } from "./place/place.component";
import { PlacesComponent } from "./places/places.component";
import { RepositoriesComponent } from "./repositories/repositories.component";
import { RepositoryComponent } from "./repository/repository.component";
import { SearchComponent } from "./search/search.component";
import { SettingsComponent } from "./settings/settings.component";
import { SourceCitationsComponent } from "./source/source-citations.component";
import { SourceGedcomComponent } from "./source/source-gedcom.component";
import { SourceOverviewComponent } from "./source/source-overview.component";
import { SourceComponent } from "./source/source.component";
import { SourcesComponent } from "./sources/sources.component";
import { SynchronizePersonComponent } from "./synchronize/synchronize-person.component";
import { SynchronizeComponent } from "./synchronize/synchronize.component";
import { confirmUnsavedChangesGuard } from "./unsaved-changes.guard";
import { BibliographyWithoutTitleComponent } from "./validation/bibliography-without-title.component";
import { DuplicateCallNumbersComponent } from "./validation/duplicate-call-numbers.component";
import { DuplicateRepositoriesComponent } from "./validation/duplicate-repositories.component";
import { DuplicateSourcesComponent } from "./validation/duplicate-sources.component";
import { MultipleFamilySearchIdsComponent } from "./validation/multiple-familysearch-ids.component";
import { OutdatedUrlsComponent } from "./validation/outdated-urls.component";
import { QueryStringCallNumbersComponent } from "./validation/query-string-call-numbers.component";
import { SourceWarningsComponent } from "./validation/source-warnings.component";
import { SourcesWithoutRepositoriesComponent } from "./validation/sources-without-repositories.component";
import { TreeIdsComponent } from "./validation/tree-ids.component";
import { UnusedMultimediaComponent } from "./validation/unused-multimedia.component";
import { UnusedSourcesComponent } from "./validation/unused-sources.component";
import { ValidationComponent } from "./validation/validation.component";

export const routes: Routes = [
  {
    // Every navigation activates a child of this route, so the guard sees
    // them all.
    path: "",
    canActivateChild: [confirmUnsavedChangesGuard],
    children: [
      { path: "settings", component: SettingsComponent },
      {
        // The pages that show the loaded file.
        path: "",
        canActivate: [ancestryDatabaseGuard],
        resources: gedcomResources,
        children: [
          { path: "", component: IndexComponent },
          { path: "search", component: SearchComponent },
          { path: "individuals", component: IndividualsComponent },
          {
            path: "individual/:xref",
            component: IndividualComponent,
            children: [
              { path: "", redirectTo: "facts", pathMatch: "full" },
              { path: "facts", component: IndividualFactsComponent },
              { path: "ancestors", component: IndividualAncestorsComponent },
              { path: "sources", component: IndividualSourcesComponent },
              { path: "gedcom", component: IndividualGedcomComponent },
            ],
          },
          { path: "families", component: FamiliesComponent },
          {
            path: "family/:xref",
            component: FamilyComponent,
            children: [
              { path: "", redirectTo: "facts", pathMatch: "full" },
              { path: "facts", component: FamilyFactsComponent },
              { path: "sources", component: FamilySourcesComponent },
              { path: "gedcom", component: FamilyGedcomComponent },
            ],
          },
          { path: "repositories", component: RepositoriesComponent },
          { path: "repository/:xref", component: RepositoryComponent },
          { path: "sources", component: SourcesComponent },
          {
            path: "source/:xref",
            component: SourceComponent,
            children: [
              { path: "", redirectTo: "overview", pathMatch: "full" },
              { path: "overview", component: SourceOverviewComponent },
              { path: "citations", component: SourceCitationsComponent },
              { path: "gedcom", component: SourceGedcomComponent },
            ],
          },
          { path: "places", component: PlacesComponent },
          {
            // Matches any number of remaining segments under `place/`, so a region
            // at any depth of the place hierarchy (e.g. "united-states/maryland")
            // gets its own URL.
            path: "place",
            children: [
              {
                matcher: (segments) => ({ consumed: segments }),
                component: PlaceComponent,
                resolve: {
                  // The matched `place/...` segments as plain, lowercased strings,
                  // e.g. ["united-states", "maryland"].
                  path: (route: ActivatedRouteSnapshot) =>
                    route.url.map((segment) => segment.path.toLowerCase()),
                },
              },
            ],
          },
          { path: "multimedias", component: MultimediasComponent },
          { path: "multimedia/:xref", component: MultimediaComponent },
          {
            path: "validation",
            component: ValidationComponent,
            children: [
              { path: "", redirectTo: "source-warnings", pathMatch: "full" },
              { path: "source-warnings", component: SourceWarningsComponent },
              {
                path: "sources-without-repositories",
                component: SourcesWithoutRepositoriesComponent,
              },
              {
                path: "duplicate-call-numbers",
                component: DuplicateCallNumbersComponent,
              },
              {
                path: "query-string-call-numbers",
                component: QueryStringCallNumbersComponent,
              },
              { path: "unused-sources", component: UnusedSourcesComponent },
              {
                path: "unused-multimedia",
                component: UnusedMultimediaComponent,
              },
              {
                path: "bibliography-without-title",
                component: BibliographyWithoutTitleComponent,
              },
              {
                path: "duplicate-repositories",
                component: DuplicateRepositoriesComponent,
              },
              { path: "tree-ids", component: TreeIdsComponent },
              {
                path: "multiple-familysearch-ids",
                component: MultipleFamilySearchIdsComponent,
              },
              { path: "outdated-urls", component: OutdatedUrlsComponent },
              {
                path: "duplicate-sources",
                component: DuplicateSourcesComponent,
              },
            ],
          },
          { path: "synchronize", component: SynchronizeComponent },
          {
            path: "synchronize/:xref",
            component: SynchronizePersonComponent,
          },
        ],
      },
      { path: "**", component: PageNotFoundComponent },
    ],
  },
];
