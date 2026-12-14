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

const gstin = yup
  .string()
  .trim()
  .uppercase()
  .matches(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, {
    message: "Enter a valid 15-character GSTIN",
    excludeEmptyString: true,
  });

export const profileSchema = yup.object({
  businessName: name("Business name"),
  address: yup.string().trim().required("Address is required"),
  phone,
  email,
  gstin,
  state: yup.string().required("Select your state"),
});

export const customerSchema = yup.object({
  gstin,
  state: yup.string(),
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
  gstRate: amount.required("Select a GST rate"),
  hsn: yup
    .string()
    .trim()
    .matches(/^[0-9]{4,8}$/, {
      message: "HSN is 4 to 8 digits",
      excludeEmptyString: true,
    }),
  min: count,
});

export const invoiceSchema = yup.object({
  customerId: yup.string().required("Select a customer"),
  due: yup.date().typeError("Pick a due date").required("Pick a due date"),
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
