import { useFormik } from "formik";
import Modal, { ErrorText, FormActions, inputClass } from "./Modal";
import { t } from "../i18n";

// fields: [{ name, label, type, wide, initial, options }]. Pass "record" to edit an existing entry.
// Labels are in English because CSV files use them as column names. They are translated here.
const FormModal = ({ title, fields, schema, record, onSave, onClose }) => {
  const formik = useFormik({
    initialValues: Object.fromEntries(
      fields.map((f) => [f.name, record?.[f.name] ?? f.initial ?? ""]),
    ),
    validationSchema: schema,
    onSubmit: (values) => {
      onSave({ ...values, id: record?.id });
      onClose();
    },
  });

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={formik.handleSubmit} noValidate>
        <div className="grid sm:grid-cols-2 gap-4">
          {fields.map(({ name, label, type = "text", wide, options }) => {
            const error = formik.touched[name] && formik.errors[name];
            return (
              <label
                key={name}
                className={`block text-sm font-medium ${wide ? "sm:col-span-2" : ""}`}
              >
                <span className="mb-1 block">{t(label)}</span>
                {options ? (
                  <select
                    aria-invalid={Boolean(error)}
                    className={inputClass}
                    {...formik.getFieldProps(name)}
                  >
                    <option value="">{t("Select")}</option>
                    {options.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type={type}
                    aria-invalid={Boolean(error)}
                    className={inputClass}
                    {...formik.getFieldProps(name)}
                  />
                )}
                <ErrorText>{error}</ErrorText>
              </label>
            );
          })}
        </div>
        <FormActions onClose={onClose} label={t("Save")} />
      </form>
    </Modal>
  );
};

export default FormModal;
