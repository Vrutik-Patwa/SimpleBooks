import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { loginSchema } from "../schemas/login";
import {
  Card,
  CardBody,
  CardHeader,
  Input,
  Link,
  Select,
  SelectItem,
  Checkbox,
  Button,
} from "@nextui-org/react";
import { EyeFilledIcon } from "../Icons/EyeFilledIcon";
import { EyeSlashFilledIcon } from "../Icons/EyeSlashFilledIcon";
import { MailIcon } from "../Icons/MailIcon";
import { countries } from "./Countries";
import { useFormik } from "formik";
import { signUp, useEnterApp } from "../routes/accounts";
import { t } from "../i18n";
import { fieldState } from "../utilities/fieldState";
import SocialSignIn from "./SocialSignIn";
import GuestSignIn from "./GuestSignIn";

const Login = () => {
  const [isVisible, setIsVisible] = useState(false);
  const enter = useEnterApp();

  const formik = useFormik({
    initialValues: {
      email: "",
      password: "",
      country: "in",
      number: "",
      terms: false,
    },
    validationSchema: loginSchema,
    onSubmit: async (
      { email, password, country, number },
      { setFieldError, setStatus }
    ) => {
      setStatus(null);
      try {
        await signUp({ email, password, country, phone: number });
        enter();
      } catch (problem) {
        if (problem.field) setFieldError(problem.field, problem.message);
        else setStatus(problem.message);
      }
    },
  });
  const {
    values,
    errors,
    touched,
    status,
    isSubmitting,
    handleBlur,
    handleChange,
    handleSubmit,
    setFieldValue,
  } = formik;

  return (
    <div className="w-full max-w-md shrink-0">
      <Card className="p-2 sm:p-4" shadow="lg">
        <CardHeader className="flex-col gap-1 text-center">
          <h1 className="text-2xl font-bold">{t("Try SimpleBooks for free")}</h1>
          <p className="text-small text-default-500">
            {t("Create your account to get started")}
          </p>
        </CardHeader>

        <CardBody className="gap-4">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="flex flex-col gap-4"
          >
            <Input
              id="email"
              name="email"
              type="email"
              label={t("Email")}
              placeholder="you@example.com"
              variant="bordered"
              autoComplete="email"
              isRequired
              isClearable
              onClear={() => setFieldValue("email", "")}
              startContent={
                <MailIcon className="text-xl text-default-400 pointer-events-none" />
              }
              value={values.email}
              onChange={handleChange}
              onBlur={handleBlur}
              {...fieldState(formik, "email")}
            />

            <Input
              id="password"
              name="password"
              type={isVisible ? "text" : "password"}
              label={t("Password")}
              placeholder={t("Enter your password")}
              description={t(
                "At least 5 characters, with a capital letter, a small letter and a number",
              )}
              variant="bordered"
              autoComplete="new-password"
              isRequired
              value={values.password}
              onChange={handleChange}
              onBlur={handleBlur}
              endContent={
                <button
                  type="button"
                  onClick={() => setIsVisible((v) => !v)}
                  aria-label={isVisible ? t("Hide password") : t("Show password")}
                >
                  {isVisible ? (
                    <EyeSlashFilledIcon className="text-2xl text-default-400 pointer-events-none" />
                  ) : (
                    <EyeFilledIcon className="text-2xl text-default-400 pointer-events-none" />
                  )}
                </button>
              }
              {...fieldState(formik, "password")}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                name="country"
                label={t("Country")}
                placeholder={t("Select")}
                variant="bordered"
                selectedKeys={values.country ? [values.country] : []}
                onChange={handleChange}
                onBlur={handleBlur}
                {...fieldState(formik, "country")}
              >
                {countries().map((country) => (
                  <SelectItem key={country.key}>{country.label}</SelectItem>
                ))}
              </Select>

              <Input
                id="number"
                name="number"
                type="tel"
                label={t("Phone number")}
                placeholder={t("10-digit mobile number")}
                variant="bordered"
                autoComplete="tel"
                isRequired
                value={values.number}
                onChange={handleChange}
                onBlur={handleBlur}
                {...fieldState(formik, "number")}
              />
            </div>

            <div>
              <Checkbox
                name="terms"
                size="sm"
                isSelected={values.terms}
                onChange={handleChange}
                onBlur={handleBlur}
              >
                {t("I agree to the terms of service and policies")}
              </Checkbox>
              {touched.terms && errors.terms && (
                <p className="text-tiny text-danger mt-1">{errors.terms}</p>
              )}
            </div>

            {status && (
              <p role="alert" className="text-small text-danger">
                {status}
              </p>
            )}
            <Button
              type="submit"
              color="primary"
              size="lg"
              className="font-semibold"
              fullWidth
              isLoading={isSubmitting}
            >
              {t("Start free trial")}
            </Button>
          </form>

          <SocialSignIn label={t("or sign up with")} />
          <GuestSignIn />

          <p className="text-center text-small text-default-500">
            {t("Already have an account?")}{" "}
            <Link as={RouterLink} to="/signin" size="sm">
              {t("Sign in")}
            </Link>
          </p>
        </CardBody>
      </Card>
    </div>
  );
};

export default Login;
