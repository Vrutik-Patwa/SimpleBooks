import * as yup from "yup";
import { t } from "../i18n";

// The server's rule: 8 characters or more, with a capital letter, a small letter and a number
const passwordRules = /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z]).{8,}$/;
const numberRules = /^[0-9]{10}$/;

// Messages are functions so they come out in the language picked when the form is checked
const required = () => t("Required");

const company = yup
  .string()
  .trim()
  .min(2, () => t("At least 2 characters"))
  .required(() => t("Company name is required"));

const phone = yup
  .string()
  .trim()
  .matches(/^\+?[0-9 ]{10,15}$/, { message: () => t("Enter 10 to 15 digits"), excludeEmptyString: true });

export const loginSchema = yup.object().shape({
  company,
  email: yup
    .string()
    .email(() => t("Enter a valid email address"))
    .required(required),
  number: yup
    .string()
    .required(required)
    .matches(numberRules, { message: () => t("Number should be 10 digits") }),
  password: yup
    .string()
    .min(8, () => t("Use at least 8 characters"))
    .matches(passwordRules, {
      message: () => t("Add a capital letter, a small letter and a number"),
    })
    .required(required),
  country: yup.string().required(required),
  terms: yup
    .boolean()
    .oneOf([true], () => t("The checkbox must be checked"))
    .required(() => t("The checkbox is required")),
});

// number rules are not right need to fix that and add terms errors that it is required with country

export const signInSchema = yup.object({
  email: loginSchema.fields.email,
  password: yup.string().required(required),
});

// After a first sign-in with Google, X or GitHub. Email only when the provider didn't share it.
export const companySchema = (needsEmail) =>
  yup.object({
    company,
    email: needsEmail ? loginSchema.fields.email : yup.string(),
    phone,
  });

// Asking for a link to reset a forgotten password
export const emailSchema = yup.object({
  email: loginSchema.fields.email,
});

// Choosing a password from an invite link or a reset link
export const newPasswordSchema = yup.object({
  password: loginSchema.fields.password,
  confirm: yup
    .string()
    .required(required)
    .oneOf([yup.ref("password")], () => t("The passwords don't match")),
});
