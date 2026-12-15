import { afterEach } from "vitest";

// Only the UI tests run in jsdom. This fills in what it lacks and NextUI or the app use.
if (typeof window !== "undefined") {
  // Node 25+ has its own localStorage, undefined unless Node is given a file, and it hides jsdom's
  for (const name of ["localStorage", "sessionStorage"]) {
    Object.defineProperty(globalThis, name, {
      configurable: true,
      value: globalThis.jsdom.window[name],
    });
  }

  await import("@testing-library/jest-dom/vitest");
  const { cleanup, configure } = await import("@testing-library/react");

  // Pages are lazy loaded, and the first load of each one is slow under test
  configure({ asyncUtilTimeout: 10000 });
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  window.matchMedia ??= (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent: () => false,
  });
  window.scrollTo = () => {};
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  HTMLDialogElement.prototype.showModal ??= function showModal() {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close ??= function close() {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
}
