import * as yup from "yup";
import { t } from "../i18n";

const passwordRules = /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z]).{5,}$/;
const numberRules = /^[0-9]{10}$/;
// min 5 characters,1 uppercase 1 lowercase,1numeric digit (regex)

// Messages are functions so they come out in the language picked when the form is checked
const required = () => t("Required");

export const loginSchema = yup.object().shape({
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
    .min(5, () => t("Use at least 5 characters"))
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

export const emailSchema = yup.object({
  email: loginSchema.fields.email,
});

export const newPasswordSchema = yup.object({
  password: loginSchema.fields.password,
  confirm: yup
    .string()
    .required(required)
    .oneOf([yup.ref("password")], () => t("The passwords don't match")),
});

export const socialSchema = yup.object({
  name: yup.string().trim().required(required),
  email: loginSchema.fields.email,
});
