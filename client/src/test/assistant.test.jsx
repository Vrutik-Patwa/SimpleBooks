// @vitest-environment jsdom
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { geminiSays } from "./fakeApi";
import { renderApp, signInAs } from "./renderApp";

const openChat = async (user) => {
  await user.click(await screen.findByRole("button", { name: "Open chat" }));
  return within(screen.getByRole("region", { name: "Assistant" }));
};

describe("Assistant", () => {
  it("answers with Gemini, through the server", async () => {
    signInAs("admin");
    geminiSays({ text: "Asha Mehta owes you the most: ₹5,030." });
    const user = userEvent.setup();
    renderApp("/home");

    const chat = await openChat(user);
    await user.type(chat.getByLabelText("Your question"), "Who should I call first?");
    await user.click(chat.getByRole("button", { name: "Send" }));

    expect(await chat.findByText("Asha Mehta owes you the most: ₹5,030.")).toBeInTheDocument();
    expect(chat.queryByText(/SimpleBooks' own rules/)).not.toBeInTheDocument();
  });

  it("answers from its own rules, and says why, once today's AI answers are used up", async () => {
    signInAs("admin");
    geminiSays({ status: 429 });
    const user = userEvent.setup();
    renderApp("/home");

    const chat = await openChat(user);
    await user.click(chat.getByRole("button", { name: "Who owes me the most?" }));

    expect(await chat.findByText(/^Total to collect/)).toBeInTheDocument();
    expect(
      chat.getByText("Today's AI answers are used up, so this comes from SimpleBooks' own rules."),
    ).toBeInTheDocument();
  });

  it("answers from its own rules without a note on a server without Gemini", async () => {
    signInAs("staff");
    const user = userEvent.setup();
    renderApp("/home");

    const chat = await openChat(user);
    await user.click(chat.getByRole("button", { name: "What is overdue?" }));

    expect(await chat.findByText(/INV-\d+/)).toBeInTheDocument();
    expect(chat.queryByText(/SimpleBooks' own rules/)).not.toBeInTheDocument();
  });

  it("shows Gemini's insights on the dashboard", async () => {
    signInAs("admin");
    geminiSays({
      insights: [{ title: "Collect overdue money", text: "₹5,030 is overdue from Asha Mehta.", tone: "bad" }],
    });
    const user = userEvent.setup();
    renderApp("/dashboard");

    await user.click(await screen.findByRole("button", { name: "Analyse" }));

    expect(await screen.findByText("₹5,030 is overdue from Asha Mehta.")).toBeInTheDocument();
    expect(screen.getByText("Written by Gemini from your figures.")).toBeInTheDocument();
  });
});
