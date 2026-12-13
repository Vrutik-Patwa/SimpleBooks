import { useFormik } from "formik";
import Modal, { ErrorText, FormActions, inputClass } from "./Modal";
import { products } from "../pages/LoggedIn/InventoryPage";
import { invoiceSchema } from "../schemas/Forms";
import { formatCurrency } from "../utilities/formatCurrency";

let nextKey = 0;
const emptyItem = () => ({ key: nextKey++, productId: "", qty: 1 });
const priceOf = (id) => products.find((p) => String(p.id) === id)?.price ?? 0;

const AddInvoiceModal = ({ onSave, onClose }) => {
  const formik = useFormik({
    initialValues: { customer: "", due: "", items: [emptyItem()] },
    validationSchema: invoiceSchema,
    onSubmit: (values) => {
      onSave({ ...values, amount: total(values.items) });
      onClose();
    },
  });
  const {
    values,
    errors,
    touched,
    getFieldProps,
    setFieldValue,
    handleSubmit,
  } = formik;

  const total = (items) =>
    items.reduce((sum, i) => sum + priceOf(i.productId) * Number(i.qty), 0);
  const errorFor = (name) => touched[name] && errors[name];

  return (
    <Modal title="New invoice" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        <div className="grid sm:grid-cols-2 gap-4">
          {[
            ["customer", "Customer name", "text"],
            ["due", "Due date", "date"],
          ].map(([name, label, type]) => (
            <label key={name} className="block text-sm font-medium">
              <span className="mb-1 block">{label}</span>
              <input
                type={type}
                aria-invalid={Boolean(errorFor(name))}
                className={inputClass}
                {...getFieldProps(name)}
              />
              <ErrorText>{errorFor(name)}</ErrorText>
            </label>
          ))}
        </div>

        <h3 className="mt-5 mb-2 text-sm font-semibold">Items</h3>
        <div className="space-y-3">
          {values.items.map((item, index) => {
            const rowError =
              (touched.items?.[index]?.productId &&
                errors.items?.[index]?.productId) ||
              (touched.items?.[index]?.qty && errors.items?.[index]?.qty);
            return (
              <div key={item.key}>
                <div className="flex items-center gap-2">
                  <select
                    aria-label={`Product ${index + 1}`}
                    className={`${inputClass} flex-1 min-w-0`}
                    {...getFieldProps(`items.${index}.productId`)}
                  >
                    <option value="">Select a product</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    aria-label={`Quantity ${index + 1}`}
                    className={`${inputClass} !w-20`}
                    {...getFieldProps(`items.${index}.qty`)}
                  />
                  <span className="w-20 text-right text-sm tabular-nums">
                    {formatCurrency(priceOf(item.productId) * Number(item.qty))}
                  </span>
                  <button
                    type="button"
                    aria-label={`Remove item ${index + 1}`}
                    disabled={values.items.length === 1}
                    onClick={() =>
                      setFieldValue(
                        "items",
                        values.items.filter((i) => i.key !== item.key),
                      )
                    }
                    className="size-8 rounded-full hover:text-rose-600 disabled:opacity-30"
                  >
                    ×
                  </button>
                </div>
                <ErrorText>{rowError}</ErrorText>
              </div>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => setFieldValue("items", [...values.items, emptyItem()])}
          className="mt-3 text-sm font-medium text-indigo-600 dark:text-indigo-400"
        >
          + Add item
        </button>

        <p className="mt-4 text-right text-2xl font-bold tabular-nums">
          Total {formatCurrency(total(values.items))}
        </p>
        <FormActions onClose={onClose} label="Save invoice" />
      </form>
    </Modal>
  );
};

export default AddInvoiceModal;
