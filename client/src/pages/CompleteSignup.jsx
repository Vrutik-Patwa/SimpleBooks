import { useEffect, useState } from "react";
import { Button, Card, CardBody, Input, Link } from "@nextui-org/react";
import { useFormik } from "formik";
import { Link as RouterLink } from "react-router-dom";
import { api } from "../api";
import { useSession } from "../context/SessionContext";
import { t } from "../i18n";
import { companySchema } from "../schemas/login";
import { fieldState } from "../utilities/fieldState";

const PROVIDER_NAMES = { google: "Google", x: "X", github: "GitHub" };

// The server's name for the company field
const formField = { businessName: "company" };

const CompanyForm = ({ account }) => {
  const { completeExternal } = useSession();
  const needsEmail = !account.email;

  const formik = useFormik({
    initialValues: { company: "", email: "", phone: "" },
    validationSchema: companySchema(needsEmail),
    onSubmit: async ({ company, email, phone }, { setFieldError, setStatus }) => {
      setStatus(null);
      try {
        await completeExternal({ businessName: company, email: needsEmail ? email : undefined, phone });
      } catch (problem) {
        const fields = Object.entries(problem.fields ?? {});
        fields.forEach(([field, message]) => setFieldError(formField[field] ?? field, message));
        if (fields.length === 0) setStatus(problem.message);
      }
    },
  });
  const { values, status, isSubmitting, handleBlur, handleChange, handleSubmit } = formik;

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <Input
        name="company"
        label={t("Company name")}
        placeholder={t("Your business, as on your invoices")}
        variant="bordered"
        autoComplete="organization"
        isRequired
        value={values.company}
        onChange={handleChange}
        onBlur={handleBlur}
        {...fieldState(formik, "company")}
      />
      {needsEmail && (
        <Input
          name="email"
          type="email"
          label={t("Email")}
          description={t("{provider} didn't share your email, so add the one to use here.", {
            provider: PROVIDER_NAMES[account.provider],
          })}
          variant="bordered"
          autoComplete="email"
          isRequired
          value={values.email}
          onChange={handleChange}
          onBlur={handleBlur}
          {...fieldState(formik, "email")}
        />
      )}
      <Input
        name="phone"
        type="tel"
        label={t("Phone (optional)")}
        variant="bordered"
        autoComplete="tel"
        value={values.phone}
        onChange={handleChange}
        onBlur={handleBlur}
        {...fieldState(formik, "phone")}
      />
      {status && (
        <p role="alert" className="text-small text-danger">
          {status}
        </p>
      )}
      <Button type="submit" color="primary" fullWidth isLoading={isSubmitting} className="font-semibold">
        {t("Finish signing up")}
      </Button>
    </form>
  );
};

// Where someone lands after signing in with Google, X or GitHub for the first time
const CompleteSignup = () => {
  const [account, setAccount] = useState();

  useEffect(() => {
    api.pendingExternal().then(setAccount, () => setAccount(null));
  }, []);

  if (account === undefined) return null;

  return (
    <main className="flex-1 flex items-center justify-center px-4 py-10">
      <Card className="w-full max-w-sm border border-divider" shadow="md">
        <CardBody className="gap-5 p-6 sm:p-8">
          <div className="space-y-1 text-center">
            <h1 className="text-2xl font-bold">{t("Name your company")}</h1>
            {account && (
              <p className="text-small text-default-500">
                {t("You're signing up with {provider} as {name}, and you'll be your company's admin.", {
                  provider: PROVIDER_NAMES[account.provider],
                  name: account.name ?? account.email ?? "",
                })}
              </p>
            )}
          </div>
          {account ? (
            <CompanyForm account={account} />
          ) : (
            <div className="space-y-3 text-center">
              <p role="alert" className="text-small text-default-500">
                {t("That sign-in took too long. Start again from the sign-in page.")}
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

export default CompleteSignup;
