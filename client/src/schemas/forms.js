import * as yup from "yup";
import { t } from "../i18n";

// Messages are functions so they come out in the language picked when the form is checked

const name = (requiredMessage) =>
  yup
    .string()
    .trim()
    .min(2, () => t("At least 2 characters"))
    .required(requiredMessage);

const phone = yup
  .string()
  .trim()
  .matches(/^\+?[0-9 ]{10,15}$/, () => t("Enter 10 to 15 digits"))
  .required(() => t("Phone is required"));

const email = yup.string().trim().email(() => t("Enter a valid email"));

const amount = yup
  .number()
  .typeError(() => t("Enter a number"))
  .min(0, () => t("Cannot be negative"));

const count = amount.integer(() => t("Whole numbers only"));

const gstin = yup
  .string()
  .trim()
  .uppercase()
  .matches(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, {
    message: () => t("Enter a valid 15-character GSTIN"),
    excludeEmptyString: true,
  });

export const profileSchema = yup.object({
  businessName: name(() => t("Business name is required")),
  address: yup
    .string()
    .trim()
    .required(() => t("Address is required")),
  phone,
  email,
  gstin,
  state: yup.string().required(() => t("Select your state")),
  upiId: yup
    .string()
    .trim()
    .matches(/^[\w.-]{2,256}@[a-zA-Z]{2,64}$/, {
      message: () => t("Enter a UPI ID like yourname@bank"),
      excludeEmptyString: true,
    }),
});

export const customerSchema = yup.object({
  gstin,
  state: yup.string(),
  name: name(() => t("Customer name is required")),
  company: yup.string().trim(),
  phone,
  email,
  balance: amount,
});

// Someone an admin adds to the team. Without a password, they get an invite link instead.
export const staffSchema = yup.object({
  name: name(() => t("Name is required")),
  email: email.required(() => t("Email is required")),
  role: yup.string().oneOf(["admin", "staff"]),
  password: yup.string().matches(/^(?=.*\d)(?=.*[a-z])(?=.*[A-Z]).{8,}$/, {
    message: () => t("At least 8 characters, with a capital letter, a small letter and a number"),
    excludeEmptyString: true,
  }),
});

export const supplierSchema = yup.object({
  name: name(() => t("Supplier name is required")),
  contact: yup.string().trim(),
  phone,
  email,
  payable: amount,
});

export const productSchema = yup.object({
  name: name(() => t("Product name is required")),
  sku: yup
    .string()
    .trim()
    .required(() => t("SKU is required")),
  price: amount.required(() => t("Price is required")),
  stock: count.required(() => t("Quantity is required")),
  gstRate: amount.required(() => t("Select a GST rate")),
  hsn: yup
    .string()
    .trim()
    .matches(/^[0-9]{4,8}$/, {
      message: () => t("HSN is 4 to 8 digits"),
      excludeEmptyString: true,
    }),
  min: count,
});

// due: what is still owed on the invoice
export const paymentSchema = (due, today) =>
  yup.object({
    amount: yup
      .number()
      .typeError(() => t("Enter a number"))
      .moreThan(0, () => t("Enter more than ₹0"))
      .max(due, () => t("More than what is still due"))
      .required(() => t("Enter the amount")),
    date: yup
      .string()
      .required(() => t("Pick a date"))
      .test("not-future", () => t("Can't be after today"), (date) => !date || date <= today),
    mode: yup.string().required(() => t("Choose how they paid")),
    reference: yup
      .string()
      .trim()
      .max(40, () => t("40 characters at most")),
  });

export const invoiceSchema = yup.object({
  customerId: yup.string().required(() => t("Select a customer")),
  due: yup
    .date()
    .typeError(() => t("Pick a due date"))
    .required(() => t("Pick a due date")),
  items: yup.array().of(
    yup.object({
      productId: yup.string().required(() => t("Select a product")),
      qty: yup
        .number()
        .typeError(() => t("Enter a quantity"))
        .integer(() => t("Whole numbers only"))
        .min(1, () => t("At least 1"))
        .required(() => t("Enter a quantity")),
    }),
  ),
});
