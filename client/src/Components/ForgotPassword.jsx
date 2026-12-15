import { useState } from "react";
import { useFormik } from "formik";
import {
  Button,
  Input,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
} from "@nextui-org/react";
import { api } from "../api";
import { t } from "../i18n";
import { emailSchema } from "../schemas/login";
import { fieldState } from "../utilities/fieldState";

// "Forgot password?" on the sign-in page. The server emails a link for choosing a new password, and
// answers the same whether or not the email has an account, so the app can't say which it was.
const ForgotPassword = ({ isOpen, email, onClose }) => {
  const [sentTo, setSentTo] = useState(null);
  const formik = useFormik({
    initialValues: { email },
    enableReinitialize: true,
    validationSchema: emailSchema,
    onSubmit: async (values, { setFieldError, setStatus }) => {
      setStatus(null);
      try {
        await api.forgotPassword(values.email.trim());
        setSentTo(values.email.trim());
      } catch (problem) {
        if (problem.fields?.email) setFieldError("email", problem.fields.email);
        else setStatus(problem.message);
      }
    },
  });

  const close = () => {
    setSentTo(null);
    formik.resetForm();
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={close} placement="center" className="text-foreground">
      <ModalContent>
        {sentTo ? (
          <>
            <ModalHeader>{t("Check your email")}</ModalHeader>
            <ModalBody>
              <p role="status" className="text-small text-default-500">
                {t(
                  "If {email} has a SimpleBooks account, we've emailed it a link to choose a new password. The link works for 2 hours.",
                  { email: sentTo },
                )}
              </p>
            </ModalBody>
            <ModalFooter>
              <Button color="primary" onPress={close}>
                {t("Done")}
              </Button>
            </ModalFooter>
          </>
        ) : (
          <form onSubmit={formik.handleSubmit} noValidate>
            <ModalHeader>{t("Reset your password")}</ModalHeader>
            <ModalBody>
              <p className="text-small text-default-500">
                {t("Enter the email you sign in with, and we'll email you a link to choose a new password.")}
              </p>
              <Input
                autoFocus
                name="email"
                type="email"
                label={t("Email")}
                variant="bordered"
                autoComplete="username"
                value={formik.values.email}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                {...fieldState(formik, "email")}
              />
              {formik.status && (
                <p role="alert" className="text-small text-danger">
                  {formik.status}
                </p>
              )}
            </ModalBody>
            <ModalFooter>
              <Button variant="light" onPress={close}>
                {t("Cancel")}
              </Button>
              <Button type="submit" color="primary" isLoading={formik.isSubmitting}>
                {t("Send link")}
              </Button>
            </ModalFooter>
          </form>
        )}
      </ModalContent>
    </Modal>
  );
};

export default ForgotPassword;
