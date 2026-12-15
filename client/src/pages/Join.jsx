import { useEffect, useState } from "react";
import { Button, Card, CardBody, Input, Link } from "@nextui-org/react";
import { useFormik } from "formik";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { useSession } from "../context/SessionContext";
import { t } from "../i18n";
import { newPasswordSchema } from "../schemas/login";
import { fieldState } from "../utilities/fieldState";

// A staff member's invite link opens here, so they can choose their own password
const Join = () => {
  const { join } = useSession();
  const [searchParams] = useSearchParams();
  const email = searchParams.get("email") ?? "";
  const token = searchParams.get("token") ?? "";
  const [invitation, setInvitation] = useState();
  const [problem, setProblem] = useState("");

  useEffect(() => {
    api.checkInvite(email, token).then(setInvitation, (error) => {
      setProblem(error.message);
      setInvitation(null);
    });
  }, [email, token]);

  const formik = useFormik({
    initialValues: { password: "", confirm: "" },
    validationSchema: newPasswordSchema,
    onSubmit: async ({ password }, { setFieldError, setStatus }) => {
      setStatus(null);
      try {
        await join({ email, token, password });
      } catch (error) {
        if (error.fields?.password) setFieldError("password", error.fields.password);
        else setStatus(error.message);
      }
    },
  });
  const { values, status, isSubmitting, handleBlur, handleChange, handleSubmit } = formik;

  if (invitation === undefined) return null;

  return (
    <main className="flex-1 flex items-center justify-center px-4 py-10">
      <Card className="w-full max-w-sm border border-divider" shadow="md">
        <CardBody className="gap-5 p-6 sm:p-8">
          {invitation ? (
            <>
              <div className="space-y-1 text-center">
                <h1 className="text-2xl font-bold">
                  {t("Join {business}", { business: invitation.businessName })}
                </h1>
                <p className="text-small text-default-500">
                  {t("{name}, choose a password to finish setting up your account for {email}.", {
                    name: invitation.name,
                    email: invitation.email,
                  })}
                </p>
              </div>
              <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
                <Input
                  name="password"
                  type="password"
                  label={t("Password")}
                  description={t(
                    "At least 8 characters, with a capital letter, a small letter and a number",
                  )}
                  variant="bordered"
                  autoComplete="new-password"
                  isRequired
                  value={values.password}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  {...fieldState(formik, "password")}
                />
                <Input
                  name="confirm"
                  type="password"
                  label={t("Confirm password")}
                  variant="bordered"
                  autoComplete="new-password"
                  isRequired
                  value={values.confirm}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  {...fieldState(formik, "confirm")}
                />
                {status && (
                  <p role="alert" className="text-small text-danger">
                    {status}
                  </p>
                )}
                <Button type="submit" color="primary" fullWidth isLoading={isSubmitting} className="font-semibold">
                  {t("Join")}
                </Button>
              </form>
            </>
          ) : (
            <div className="space-y-3 text-center">
              <h1 className="text-2xl font-bold">{t("Invite link")}</h1>
              <p role="alert" className="text-small text-default-500">
                {problem}
              </p>
              <Link as={RouterLink} to="/signin" size="sm">
                {t("Go to sign in")}
              </Link>
            </div>
          )}
        </CardBody>
      </Card>
    </main>
  );
};

export default Join;
