import * as yup from "yup";

const name = (label) =>
  yup
    .string()
    .trim()
    .min(2, "At least 2 characters")
    .required(`${label} is required`);

const phone = yup
  .string()
  .trim()
  .matches(/^\+?[0-9 ]{10,15}$/, "Enter 10 to 15 digits")
  .required("Phone is required");

const email = yup.string().trim().email("Enter a valid email");

const amount = yup
  .number()
  .typeError("Enter a number")
  .min(0, "Cannot be negative");

const count = amount.integer("Whole numbers only");

export const customerSchema = yup.object({
  name: name("Customer name"),
  company: yup.string().trim(),
  phone,
  email,
  balance: amount,
});

export const supplierSchema = yup.object({
  name: name("Supplier name"),
  contact: yup.string().trim(),
  phone,
  email,
  payable: amount,
});

export const productSchema = yup.object({
  name: name("Product name"),
  sku: yup.string().trim().required("SKU is required"),
  price: amount.required("Price is required"),
  stock: count.required("Quantity is required"),
  min: count,
});

export const invoiceSchema = yup.object({
  customer: name("Customer name"),
  due: yup
    .date()
    .typeError("Pick a due date")
    .min(
      new Date(new Date().setHours(0, 0, 0, 0)),
      "Due date cannot be in the past",
    )
    .required("Pick a due date"),
  items: yup.array().of(
    yup.object({
      productId: yup.string().required("Select a product"),
      qty: yup
        .number()
        .typeError("Enter a quantity")
        .integer("Whole numbers only")
        .min(1, "At least 1")
        .required("Enter a quantity"),
    }),
  ),
});
