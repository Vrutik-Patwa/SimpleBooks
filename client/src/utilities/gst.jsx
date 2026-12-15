// GST slabs since 22 Sept 2025. Check the correct rate for each product.
export const GST_RATES = [0, 5, 18, 40];

export const STATES = [
  "Andaman and Nicobar Islands",
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chandigarh",
  "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu and Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Ladakh",
  "Lakshadweep",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Puducherry",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
];

const round = (n) => Math.round(n * 100) / 100;

// IGST applies when the customer is in another state
export const isInterState = (customer, profile) =>
  Boolean(customer?.state && profile.state && customer.state !== profile.state);

// Prices are before tax. Same state: CGST + SGST. Different state: IGST.
export const gstTotals = (items, interState) => {
  const taxable = round(
    items.reduce((sum, i) => sum + i.price * Number(i.qty), 0),
  );
  const tax = round(
    items.reduce(
      (sum, i) => sum + (i.price * Number(i.qty) * (i.gstRate ?? 0)) / 100,
      0,
    ),
  );
  const cgst = interState ? 0 : round(tax / 2);
  return {
    taxable,
    cgst,
    sgst: interState ? 0 : round(tax - cgst),
    igst: interState ? tax : 0,
    total: round(taxable + tax),
  };
};
