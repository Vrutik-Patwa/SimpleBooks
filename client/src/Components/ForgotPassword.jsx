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
import { findAccount, resetPassword } from "../routes/accounts";
import { t } from "../i18n";
import { emailSchema, newPasswordSchema } from "../schemas/login";
import { fieldState } from "../utilities/fieldState";

const ResetSteps = ({ initialEmail, onCancel, onDone }) => {
  const [email, setEmail] = useState(null);

  const find = useFormik({
    initialValues: { email: initialEmail },
    validationSchema: emailSchema,
    onSubmit: (values, { setFieldError }) => {
      if (findAccount(values.email)) setEmail(values.email.trim());
      else setFieldError("email", t("No account uses this email"));
    },
  });

  const choose = useFormik({
    initialValues: { password: "", confirm: "" },
    validationSchema: newPasswordSchema,
    onSubmit: async (values, { setStatus }) => {
      try {
        await resetPassword(email, values.password);
        onDone(email);
      } catch (problem) {
        setStatus(problem.message);
      }
    },
  });

  const cancel = (
    <Button variant="light" onPress={onCancel}>
      {t("Cancel")}
    </Button>
  );

  if (!email) {
    return (
      <form onSubmit={find.handleSubmit} noValidate>
        <ModalHeader>{t("Reset your password")}</ModalHeader>
        <ModalBody>
          <p className="text-small text-default-500">
            {t("Enter the email you signed up with.")}
          </p>
          <Input
            autoFocus
            name="email"
            type="email"
            label={t("Email")}
            variant="bordered"
            autoComplete="username"
            value={find.values.email}
            onChange={find.handleChange}
            onBlur={find.handleBlur}
            {...fieldState(find, "email")}
          />
        </ModalBody>
        <ModalFooter>
          {cancel}
          <Button type="submit" color="primary">
            {t("Continue")}
          </Button>
        </ModalFooter>
      </form>
    );
  }

  return (
    <form onSubmit={choose.handleSubmit} noValidate>
      <ModalHeader>{t("Choose a new password")}</ModalHeader>
      <ModalBody>
        <p className="text-small text-default-500">
          {t(
            "For {email}. There's no email server in this demo, so you can set it here instead of through an emailed link.",
            { email },
          )}
        </p>
        <Input
          autoFocus
          name="password"
          type="password"
          label={t("New password")}
          description={t(
            "At least 5 characters, with a capital letter, a small letter and a number",
          )}
          variant="bordered"
          autoComplete="new-password"
          value={choose.values.password}
          onChange={choose.handleChange}
          onBlur={choose.handleBlur}
          {...fieldState(choose, "password")}
        />
        <Input
          name="confirm"
          type="password"
          label={t("Confirm new password")}
          variant="bordered"
          autoComplete="new-password"
          value={choose.values.confirm}
          onChange={choose.handleChange}
          onBlur={choose.handleBlur}
          {...fieldState(choose, "confirm")}
        />
        {choose.status && (
          <p role="alert" className="text-small text-danger">
            {choose.status}
          </p>
        )}
      </ModalBody>
      <ModalFooter>
        {cancel}
        <Button type="submit" color="primary" isLoading={choose.isSubmitting}>
          {t("Save password")}
        </Button>
      </ModalFooter>
    </form>
  );
};

const ForgotPassword = ({ isOpen, email, onClose, onDone }) => (
  <Modal
    isOpen={isOpen}
    onClose={onClose}
    placement="center"
    className="text-foreground"
  >
    <ModalContent>
      <ResetSteps initialEmail={email} onCancel={onClose} onDone={onDone} />
    </ModalContent>
  </Modal>
);

export default ForgotPassword;
