import { useState } from "react";
import { Button, Card, CardBody, Input, Link } from "@nextui-org/react";
import { useFormik } from "formik";
import { MailIcon } from "../Icons/MailIcon";
import { EyeFilledIcon } from "../Icons/EyeFilledIcon";
import { EyeSlashFilledIcon } from "../Icons/EyeSlashFilledIcon";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import { useSession } from "../context/SessionContext";
import { signInSchema } from "../schemas/login";
import { t } from "../i18n";
import { fieldState } from "../utilities/fieldState";
import ForgotPassword from "../Components/ForgotPassword";
import GuestSignIn from "../Components/GuestSignIn";
import SocialSignIn from "../Components/SocialSignIn";

// Why the server sent someone back here after Google, X or GitHub
const externalProblem = (code) =>
  ({
    external: t("Couldn't sign you in with that account. Try again."),
    "email-taken": t("An account with this email already exists. Sign in with your password."),
    locked: t("Too many wrong passwords. Try again in 5 minutes."),
  })[code] ?? "";

const Signin = () => {
  const { signIn } = useSession();
  const [searchParams] = useSearchParams();
  const [isVisible, setIsVisible] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState(() => externalProblem(searchParams.get("error")));

  const formik = useFormik({
    initialValues: {
      email: "",
      password: "",
    },
    validationSchema: signInSchema,
    onSubmit: async ({ email, password }) => {
      setError("");
      try {
        await signIn(email, password);
      } catch (problem) {
        setError(problem.message);
      }
    },
  });
  const {
    values,
    isSubmitting,
    handleBlur,
    handleChange,
    handleSubmit,
    setFieldValue,
  } = formik;

  return (
    <main className="flex-1 flex items-center justify-center px-4 py-10">
      <Card className="w-full max-w-sm border border-divider" shadow="md">
        <CardBody className="gap-5 p-6 sm:p-8">
          <div className="space-y-1 text-center">
            <h1 className="text-2xl font-bold">{t("Welcome back")}</h1>
            <p className="text-small text-default-500">
              {t("Sign in to your SimpleBooks account")}
            </p>
          </div>
          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
            <Input
              id="email"
              name="email"
              type="email"
              label={t("Email")}
              placeholder="you@example.com"
              variant="bordered"
              autoComplete="username"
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
            <div className="flex flex-col gap-2">
              <Input
                id="password"
                name="password"
                type={isVisible ? "text" : "password"}
                label={t("Password")}
                placeholder={t("Enter your password")}
                variant="bordered"
                autoComplete="current-password"
                isRequired
                value={values.password}
                onChange={handleChange}
                onBlur={handleBlur}
                {...fieldState(formik, "password")}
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
              />
              <button
                type="button"
                className="self-end text-small text-primary hover:opacity-80"
                onClick={() => setResetting(true)}
              >
                {t("Forgot password?")}
              </button>
            </div>
            {error && (
              <p role="alert" className="text-small text-danger">
                {error}
              </p>
            )}
            <Button
              type="submit"
              fullWidth
              isLoading={isSubmitting}
              className="bg-button text-black font-semibold"
            >
              {t("Sign in")}
            </Button>
          </form>

          <SocialSignIn label={t("or continue with")} />
          <GuestSignIn />

          <p className="text-center text-small text-default-500">
            {t("Don't have an account?")}{" "}
            <Link as={RouterLink} to="/signup" size="sm">
              {t("Sign up")}
            </Link>
          </p>
        </CardBody>
      </Card>
      <ForgotPassword isOpen={resetting} email={values.email} onClose={() => setResetting(false)} />
    </main>
  );
};

export default Signin;
