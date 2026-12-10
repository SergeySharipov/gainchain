import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { IsRestoringProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const hydration = vi.hoisted(() => ({ mocked: false, value: false }));
vi.mock("@/hooks/use-hydrated", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/hooks/use-hydrated")>();
  return { useHydrated: () => (hydration.mocked ? hydration.value : real.useHydrated()) };
});

import { HydrationGate } from "./hydration-gate";

const PAGE = "cached page content";

function render({ restoring }: { restoring: boolean }) {
  return renderToString(
    createElement(IsRestoringProvider, { value: restoring }, createElement(HydrationGate, null, PAGE)),
  );
}

beforeEach(() => {
  hydration.mocked = false;
});

describe("HydrationGate", () => {
  it("renders the placeholder, not the page, on the server", () => {
    const html = render({ restoring: false });
    expect(html).not.toContain(PAGE);
    expect(html).toContain('role="status"');
  });

  it("holds the page while the cache is still restoring in the browser", () => {
    hydration.mocked = true;
    hydration.value = true;
    expect(render({ restoring: true })).not.toContain(PAGE);
  });

  it("mounts the page once hydrated and restored", () => {
    hydration.mocked = true;
    hydration.value = true;
    const html = render({ restoring: false });
    expect(html).toContain(PAGE);
    expect(html).not.toContain('role="status"');
  });
});
