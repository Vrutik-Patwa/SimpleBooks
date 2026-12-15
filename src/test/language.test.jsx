// @vitest-environment jsdom
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setLanguage } from "../i18n";
import { renderApp, signInAs } from "./renderApp";

afterEach(() => {
  setLanguage("en");
  vi.restoreAllMocks();
});

describe("Language switch", () => {
  it("switches to Hindi, remembers it, and switches back", async () => {
    signInAs("admin");
    const user = userEvent.setup();
    const { unmount } = renderApp("/home");

    await user.click((await screen.findAllByRole("button", { name: "हिन्दी" }))[0]);
    expect(await screen.findByRole("heading", { name: "आज के काम" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "इनवॉइस" }).length).toBeGreaterThan(0);
    expect(document.documentElement.lang).toBe("hi");
    expect(document.title).toBe("होम · SimpleBooks");
    expect(localStorage.getItem("simplebooks-language")).toBe("hi");

    unmount();
    renderApp("/invoicing");
    expect(await screen.findByRole("heading", { level: 1, name: "इनवॉइस" })).toBeInTheDocument();
    expect(screen.getAllByText("आंशिक भुगतान").length).toBeGreaterThan(0);

    await user.click(screen.getAllByRole("button", { name: "English" })[0]);
    expect(await screen.findByRole("heading", { level: 1, name: "Invoices" })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("en");
  });
});

describe("In Hindi", () => {
  let warn;
  const missing = () =>
    warn.mock.calls.map(([message]) => String(message)).filter((m) => m.startsWith("No hi"));

  beforeEach(() => {
    localStorage.setItem("simplebooks-language", "hi");
    warn = vi.spyOn(console, "warn");
  });

  const openDialog = async (user, button, name) => {
    await user.click((await screen.findAllByRole("button", { name: button }))[0]);
    return within(screen.getByRole("dialog", { name }));
  };

  // Each page, and the dialogs that show statuses, payment modes and form fields
  it.each([
    ["/home", "आज के काम"],
    ["/dashboard", "डैशबोर्ड"],
    ["/inventory", "स्टॉक", ["+ प्रोडक्ट जोड़ें", "प्रोडक्ट जोड़ें"]],
    ["/suppliers", "सप्लायर", ["+ सप्लायर जोड़ें", "सप्लायर जोड़ें"]],
    ["/profile", "प्रोफ़ाइल"],
    ["/pricing", "प्लान"],
  ])("has Hindi for everything on %s", async (path, heading, dialog) => {
    signInAs("admin");
    const user = userEvent.setup();
    renderApp(path);

    expect(await screen.findByRole("heading", { name: heading })).toBeInTheDocument();
    if (dialog) await openDialog(user, ...dialog);
    expect(missing()).toEqual([]);
  });

  it("has Hindi for invoices, payments and statements", async () => {
    signInAs("admin");
    const user = userEvent.setup();
    const { unmount } = renderApp("/invoicing");

    let dialog = await openDialog(user, "INV-1043 देखें", "INV-1043");
    expect(dialog.getByText("राशि शब्दों में:")).toBeInTheDocument();
    expect(dialog.getByText("रुपये दस हज़ार तीस मात्र")).toBeInTheDocument();
    expect(dialog.getByText(/ · UPI$/)).toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: "बंद करें" }));
    dialog = await openDialog(user, "+ नया इनवॉइस", "नया इनवॉइस");
    await user.click(dialog.getByRole("button", { name: "इनवॉइस सेव करें" }));
    expect(dialog.getByText("देय तिथि चुनें")).toBeInTheDocument();
    unmount();

    renderApp("/customers");
    dialog = await openDialog(user, "+ ग्राहक जोड़ें", "ग्राहक जोड़ें");
    await user.click(dialog.getByRole("button", { name: "बंद करें" }));
    await openDialog(user, "Mehta Stores का खाता विवरण", "Mehta Stores का खाता विवरण");
    expect(missing()).toEqual([]);
  });

  it.each([
    ["/signin", "फिर से स्वागत है"],
    ["/signup", "SimpleBooks मुफ़्त में आज़माएँ"],
    ["/home", "SimpleBooks मुफ़्त में आज़माएँ"],
    ["/features", "आपका हिसाब-किताब, आसान"],
    ["/pricing", "आसान प्लान"],
    ["/invoicing", "बिल भेजें और देखें किसने भुगतान किया"],
    ["/customers", "जानें कि किसने अभी भुगतान नहीं किया"],
    ["/inventory", "अपने स्टॉक पर पूरी नज़र रखें"],
    ["/no-such-page", "पेज नहीं मिला"],
  ])("has Hindi for everything on %s before signing in", async (path, heading) => {
    renderApp(path);

    expect(await screen.findByRole("heading", { level: 1, name: heading })).toBeInTheDocument();
    expect(missing()).toEqual([]);
  });
});
