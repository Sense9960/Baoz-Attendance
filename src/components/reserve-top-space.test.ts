import { afterEach, describe, expect, it, vi } from "vitest";
import { reserveTopSpace } from "./reserve-top-space";

afterEach(() => vi.unstubAllGlobals());

describe("reserveTopSpace", () => {
  it("pads the page by the banner height and gives it back afterwards", () => {
    const body = { style: { paddingTop: "" }, classList: { add: vi.fn() } };
    const disconnect = vi.fn();
    vi.stubGlobal("document", { body });
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(private readonly run: () => void) {}
        observe = () => this.run();
        disconnect = disconnect;
      },
    );

    const release = reserveTopSpace({ offsetHeight: 36 } as HTMLElement);
    expect(body.style.paddingTop).toBe("36px");

    release?.();
    expect(body.style.paddingTop).toBe("");
    expect(disconnect).toHaveBeenCalled();
  });
});
