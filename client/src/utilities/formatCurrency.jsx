const CURRENCY_FORMATTER = new Intl.NumberFormat("en-in", {
  currency: "INR",
  style: "currency",
});

const ESTIMATE_FORMATTER = new Intl.NumberFormat("en-in", {
  currency: "INR",
  style: "currency",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function formatCurrency(number) {
  return CURRENCY_FORMATTER.format(number);
}

// Forecasts are rough, so round to the nearest hundred and drop the paise
export function formatEstimate(number) {
  return ESTIMATE_FORMATTER.format(Math.round(number / 100) * 100);
}
