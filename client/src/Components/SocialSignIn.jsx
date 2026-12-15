import { useEffect, useState } from "react";
import { useFormik } from "formik";
import {
  Button,
  Divider,
  Input,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
} from "@nextui-org/react";
import { GitHubIcon, GoogleIcon, XIcon } from "../Icons/BrandIcons";
import { PROVIDERS, socialSignIn, useEnterApp } from "../routes/accounts";
import { googleConfigured, loadGoogle, signInWithGoogle } from "../routes/google";
import { t } from "../i18n";
import { socialSchema } from "../schemas/login";
import { fieldState } from "../utilities/fieldState";

const icons = { google: GoogleIcon, x: XIcon, github: GitHubIcon };

// Takes the place of the provider's own sign-in window until SimpleBooks is connected to it
const StandInForm = ({ provider, onCancel, onDone }) => {
  const name = PROVIDERS[provider];
  const formik = useFormik({
    initialValues: { name: "", email: "" },
    validationSchema: socialSchema,
    onSubmit: (values) => {
      socialSignIn(provider, values);
      onDone();
    },
  });
  const { values, handleBlur, handleChange, handleSubmit } = formik;

  return (
    <form onSubmit={handleSubmit} noValidate>
      <ModalHeader>{t("Continue with {name}", { name })}</ModalHeader>
      <ModalBody>
        <p className="text-small text-default-500">
          {t(
            "SimpleBooks isn't connected to {name} yet, so enter the name and email you would sign in with there.",
            { name },
          )}
        </p>
        <Input
          autoFocus
          name="name"
          label={t("Name")}
          variant="bordered"
          autoComplete="name"
          value={values.name}
          onChange={handleChange}
          onBlur={handleBlur}
          {...fieldState(formik, "name")}
        />
        <Input
          name="email"
          type="email"
          label={t("Email")}
          variant="bordered"
          autoComplete="email"
          value={values.email}
          onChange={handleChange}
          onBlur={handleBlur}
          {...fieldState(formik, "email")}
        />
      </ModalBody>
      <ModalFooter>
        <Button variant="light" onPress={onCancel}>
          {t("Cancel")}
        </Button>
        <Button type="submit" color="primary">
          {t("Continue")}
        </Button>
      </ModalFooter>
    </form>
  );
};

const SocialSignIn = ({ label }) => {
  const enter = useEnterApp();
  const [standIn, setStandIn] = useState(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (googleConfigured) loadGoogle().catch(() => {});
  }, []);

  const choose = async (provider) => {
    setError("");
    if (provider !== "google" || !googleConfigured) {
      setStandIn(provider);
      setOpen(true);
      return;
    }
    try {
      socialSignIn("google", await signInWithGoogle());
      enter();
    } catch (problem) {
      setError(problem.message);
    }
  };

  return (
    <>
      <div className="flex items-center gap-3">
        <Divider className="flex-1" />
        <span className="text-tiny text-default-400">{label}</span>
        <Divider className="flex-1" />
      </div>
      <div className="grid grid-cols-3 gap-3">
        {Object.entries(PROVIDERS).map(([id, name]) => {
          const Icon = icons[id];
          return (
            <Button
              key={id}
              variant="bordered"
              className="min-w-0 gap-1.5 px-2"
              aria-label={t("Continue with {name}", { name })}
              startContent={<Icon className="shrink-0 text-lg" />}
              onPress={() => choose(id)}
            >
              <span className="max-[359px]:hidden">{name}</span>
            </Button>
          );
        })}
      </div>
      {error && (
        <p role="alert" className="text-small text-danger">
          {error}
        </p>
      )}
      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        placement="center"
        className="text-foreground"
      >
        <ModalContent>
          <StandInForm
            provider={standIn}
            onCancel={() => setOpen(false)}
            onDone={() => {
              setOpen(false);
              enter();
            }}
          />
        </ModalContent>
      </Modal>
    </>
  );
};

export default SocialSignIn;
