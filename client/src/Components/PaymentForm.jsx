import { useFormik } from "formik";
import { ErrorText, FormActions, inputClass } from "./Modal";
import { today, useData } from "../context/DataContext";
import { t } from "../i18n";
import { paymentSchema } from "../schemas/forms";
import { balanceOf, PAYMENT_MODES } from "../utilities/payments";
import { formatCurrency } from "../utilities/formatCurrency";

// Records money received against one invoice. Starts with the whole amount still due.
const PaymentForm = ({ invoice, onDone, onCancel = onDone }) => {
  const { addPayment } = useData();
  const due = balanceOf(invoice);

  const formik = useFormik({
    initialValues: { amount: due, date: today(), mode: "UPI", reference: "" },
    validationSchema: paymentSchema(due, today()),
    onSubmit: ({ amount, date, mode, reference }) => {
      addPayment(invoice.id, {
        amount: Number(amount),
        date,
        mode,
        reference: reference.trim(),
      });
      onDone();
    },
  });
  const { getFieldProps, handleSubmit, touched, errors } = formik;
  const field = (name) => ({
    ...getFieldProps(name),
    "aria-invalid": Boolean(touched[name] && errors[name]),
  });
  const error = (name) => touched[name] && errors[name];

  return (
    <form onSubmit={handleSubmit} noValidate>
      <p className="mb-3 text-sm">
        {t("{amount} is still due on {id}.", {
          amount: formatCurrency(due),
          id: invoice.id,
        })}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium">
          <span className="mb-1 block">{t("Amount received (₹)")}</span>
          <input type="number" step="0.01" min="0" className={inputClass} {...field("amount")} />
          <ErrorText>{error("amount")}</ErrorText>
        </label>
        <label className="block text-sm font-medium">
          <span className="mb-1 block">{t("Date")}</span>
          <input type="date" max={today()} className={inputClass} {...field("date")} />
          <ErrorText>{error("date")}</ErrorText>
        </label>
        <label className="block text-sm font-medium">
          <span className="mb-1 block">{t("Paid by")}</span>
          <select className={inputClass} {...field("mode")}>
            {PAYMENT_MODES.map((mode) => (
              <option key={mode} value={mode}>
                {t(mode)}
              </option>
            ))}
          </select>
          <ErrorText>{error("mode")}</ErrorText>
        </label>
        <label className="block text-sm font-medium">
          <span className="mb-1 block">{t("Reference (optional)")}</span>
          <input
            className={inputClass}
            placeholder={t("UPI or cheque number")}
            {...field("reference")}
          />
          <ErrorText>{error("reference")}</ErrorText>
        </label>
      </div>
      <FormActions onClose={onCancel} label={t("Save payment")} />
    </form>
  );
};

export default PaymentForm;
