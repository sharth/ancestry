import {
  createEnvironmentInjector,
  EnvironmentInjector,
  runInInjectionContext,
} from "@angular/core";
import { TestBed } from "@angular/core/testing";
import type {
  ActivatedRouteSnapshot,
  RouterStateSnapshot,
} from "@angular/router";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  confirmUnsavedChangesGuard,
  UnsavedChangesService,
} from "./unsaved-changes.guard";

describe("confirmUnsavedChangesGuard", () => {
  // The guard doesn't read the router snapshots, so empty fakes stand in.
  // oxlint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment
  const childRoute = {} as ActivatedRouteSnapshot;
  // oxlint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment
  const state = {} as RouterStateSnapshot;

  function runGuard() {
    return TestBed.runInInjectionContext(() =>
      confirmUnsavedChangesGuard(childRoute, state),
    );
  }

  /** Registers `check` the way a component would; destroying the returned
   * injector stands in for the component going away. */
  function register(check: () => boolean) {
    const injector = createEnvironmentInjector(
      [],
      TestBed.inject(EnvironmentInjector),
    );
    // createEnvironmentInjector() hands back an EnvironmentInjector it built
    // itself, which this rule can't see.
    // oxlint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment
    runInInjectionContext(injector, () => {
      TestBed.inject(UnsavedChangesService).register(check);
    });
    return injector;
  }

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("allows navigation without prompting when there are no unsaved changes", () => {
    register(() => false);
    const confirmSpy = vi.spyOn(window, "confirm");

    expect(runGuard()).toBe(true);
    expect(confirmSpy).not.toHaveBeenCalled();
  });

  it("allows navigation when there are unsaved changes and the user confirms", () => {
    register(() => true);
    vi.spyOn(window, "confirm").mockReturnValue(true);

    expect(runGuard()).toBe(true);
  });

  it("blocks navigation when there are unsaved changes and the user declines", () => {
    register(() => true);
    vi.spyOn(window, "confirm").mockReturnValue(false);

    expect(runGuard()).toBe(false);
  });

  it("stops asking once whatever had unsaved changes is destroyed", () => {
    register(() => true).destroy();
    const confirmSpy = vi.spyOn(window, "confirm");

    expect(runGuard()).toBe(true);
    expect(confirmSpy).not.toHaveBeenCalled();
  });
});
