import { describe, expect, it } from "vitest";
import { amountInWords } from "./amountInWords";

describe("amountInWords", () => {
  it.each([
    [0, "Rupees Zero Only"],
    [1, "Rupees One Only"],
    [15, "Rupees Fifteen Only"],
    [99, "Rupees Ninety Nine Only"],
    [100, "Rupees One Hundred Only"],
    [2360, "Rupees Two Thousand Three Hundred Sixty Only"],
    [10030, "Rupees Ten Thousand Thirty Only"],
    [100000, "Rupees One Lakh Only"],
    [10000000, "Rupees One Crore Only"],
  ])("writes %d", (amount, text) => {
    expect(amountInWords(amount)).toBe(text);
  });

  it("groups large amounts the Indian way", () => {
    expect(amountInWords(12345678)).toBe(
      "Rupees One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight Only",
    );
  });

  it("counts crores past 99 in lakhs and thousands too", () => {
    expect(amountInWords(2505000000)).toBe("Rupees Two Hundred Fifty Crore Fifty Lakh Only");
    expect(amountInWords(1234500000000)).toBe(
      "Rupees One Lakh Twenty Three Thousand Four Hundred Fifty Crore Only",
    );
  });

  it("adds paise", () => {
    expect(amountInWords(8684.8)).toBe(
      "Rupees Eight Thousand Six Hundred Eighty Four and Eighty Paise Only",
    );
    expect(amountInWords(117.99)).toBe("Rupees One Hundred Seventeen and Ninety Nine Paise Only");
    expect(amountInWords(0.5)).toBe("Fifty Paise Only");
  });
});

describe("amountInWords in Hindi", () => {
  it.each([
    [0, "रुपये शून्य मात्र"],
    [1, "रुपये एक मात्र"],
    [47, "रुपये सैंतालीस मात्र"],
    [99, "रुपये निन्यानबे मात्र"],
    [100, "रुपये एक सौ मात्र"],
    [2360, "रुपये दो हज़ार तीन सौ साठ मात्र"],
    [10030, "रुपये दस हज़ार तीस मात्र"],
    [100000, "रुपये एक लाख मात्र"],
  ])("writes %d", (amount, text) => {
    expect(amountInWords(amount, "hi")).toBe(text);
  });

  it("has its own word for every number below a hundred", () => {
    const below100 = Array.from({ length: 99 }, (_, i) => amountInWords(i + 1, "hi"));
    expect(new Set(below100).size).toBe(99);
    expect(below100.every((text) => /^रुपये \S+ मात्र$/.test(text))).toBe(true);
    expect(below100[76]).toBe("रुपये सतहत्तर मात्र");
    expect(below100[88]).toBe("रुपये नवासी मात्र");
  });

  it("groups large amounts the Indian way and adds paise", () => {
    expect(amountInWords(12345678, "hi")).toBe(
      "रुपये एक करोड़ तेईस लाख पैंतालीस हज़ार छह सौ अठहत्तर मात्र",
    );
    expect(amountInWords(8684.8, "hi")).toBe("रुपये आठ हज़ार छह सौ चौरासी और अस्सी पैसे मात्र");
    expect(amountInWords(0.5, "hi")).toBe("पचास पैसे मात्र");
  });
});
