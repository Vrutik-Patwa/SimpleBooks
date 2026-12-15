import { language } from "../i18n";

const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

// Hindi has its own word for every number below a hundred
const HINDI = [
  "",
  ...`एक दो तीन चार पाँच छह सात आठ नौ दस
    ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस
    इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस
    इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस
    इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास
    इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ
    इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर
    इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उन्यासी अस्सी
    इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे
    इक्यानबे बानबे तिरानबे चौरानबे पंचानबे छियानबे सत्तानबे अट्ठानबे निन्यानबे`
    .trim()
    .split(/\s+/),
];

const WORDS = {
  en: {
    belowHundred: (n) =>
      n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]} ${ONES[n % 10]}`.trim(),
    units: ["Crore", "Lakh", "Thousand", "Hundred"],
    rupees: "Rupees",
    zero: "Zero",
    and: "and",
    paise: "Paise",
    only: "Only",
  },
  hi: {
    belowHundred: (n) => HINDI[n],
    units: ["करोड़", "लाख", "हज़ार", "सौ"],
    rupees: "रुपये",
    zero: "शून्य",
    and: "और",
    paise: "पैसे",
    only: "मात्र",
  },
};

// Indian grouping: crore, lakh, thousand, then hundreds
const words = (n, w) => {
  const [crore, lakh, thousand, hundred] = w.units;
  return [
    [Math.floor(n / 1e7), crore],
    [Math.floor((n % 1e7) / 1e5), lakh],
    [Math.floor((n % 1e5) / 1e3), thousand],
    [Math.floor((n % 1e3) / 100), hundred],
  ]
    .filter(([count]) => count)
    // Above 99 crore the crore count needs its own lakhs and thousands
    .map(([count, unit]) => `${count > 99 ? words(count, w) : w.belowHundred(count)} ${unit}`)
    .concat(n % 100 ? w.belowHundred(n % 100) : [])
    .join(" ");
};

// For invoices: 10030 becomes "Rupees Ten Thousand Thirty Only", or "रुपये दस हज़ार तीस मात्र"
export const amountInWords = (amount, lang = language()) => {
  const w = WORDS[lang] ?? WORDS.en;
  const paise = Math.round(Math.abs(amount) * 100);
  const rupees = Math.floor(paise / 100);
  const cents = paise % 100;
  if (!rupees) {
    return cents
      ? `${w.belowHundred(cents)} ${w.paise} ${w.only}`
      : `${w.rupees} ${w.zero} ${w.only}`;
  }
  const paisePart = cents ? ` ${w.and} ${w.belowHundred(cents)} ${w.paise}` : "";
  return `${w.rupees} ${words(rupees, w)}${paisePart} ${w.only}`;
};
