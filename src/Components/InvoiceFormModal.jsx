import { useFormik } from "formik";
import Modal, { ErrorText, FormActions, inputClass } from "./Modal";
import { useData } from "../context/dataContext";
import { invoiceSchema } from "../schemas/Forms";
import { formatCurrency } from "../utilities/formatCurrency";

let nextKey = 0;
const emptyItem = () => ({
  key: nextKey++,
  productId: "",
  name: "",
  price: 0,
  qty: 1,
});
const total = (items) =>
  items.reduce((sum, i) => sum + i.price * Number(i.qty), 0);

// Pass "invoice" to edit an existing one
const InvoiceFormModal = ({ invoice, onClose }) => {
  const { customers, products, saveInvoice } = useData();

  const formik = useFormik({
    initialValues: {
      customerId: invoice?.customerId ?? "",
      due: invoice?.due ?? "",
      items: invoice
        ? invoice.items.map((i) => ({ ...i, key: nextKey++ }))
        : [emptyItem()],
    },
    validationSchema: invoiceSchema,
    onSubmit: ({ customerId, due, items }) => {
      if (shortage(items)) return;
      const lines = items.map(({ productId, name, price, qty }) => ({
        productId,
        name,
        price,
        qty: Number(qty),
      }));
      const customer =
        customers.find((c) => c.id === customerId)?.name ?? invoice.customer;
      saveInvoice({
        id: invoice?.id,
        customerId,
        customer,
        due,
        items: lines,
        amount: total(lines),
      });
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
  const errorFor = (name) => touched[name] && errors[name];

  // Stock check. Items already on this invoice count as available.
  const shortage = (items) => {
    for (const p of products) {
      const wanted = items
        .filter((i) => i.productId === p.id)
        .reduce((sum, i) => sum + Number(i.qty), 0);
      const already = (invoice?.items ?? [])
        .filter((i) => i.productId === p.id)
        .reduce((sum, i) => sum + i.qty, 0);
      if (wanted > already && wanted > p.stock + already)
        return `Only ${p.stock + already} of ${p.name} in stock`;
    }
    return "";
  };

  const pickProduct = (index, productId) => {
    const product = products.find((p) => p.id === productId);
    setFieldValue(`items.${index}`, {
      ...values.items[index],
      productId,
      name: product?.name ?? "",
      price: product?.price ?? 0,
    });
  };

  return (
    <Modal
      title={invoice ? `Edit ${invoice.id}` : "New invoice"}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} noValidate>
        <div className="grid sm:grid-cols-2 gap-4">
          <label className="block text-sm font-medium">
            <span className="mb-1 block">Customer</span>
            <select className={inputClass} {...getFieldProps("customerId")}>
              <option value="">
                {customers.length
                  ? "Select a customer"
                  : "Add a customer first"}
              </option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
              {invoice &&
                !customers.some((c) => c.id === invoice.customerId) && (
                  <option value={invoice.customerId}>{invoice.customer}</option>
                )}
            </select>
            <ErrorText>{errorFor("customerId")}</ErrorText>
          </label>
          <label className="block text-sm font-medium">
            <span className="mb-1 block">Due date</span>
            <input
              type="date"
              className={inputClass}
              {...getFieldProps("due")}
            />
            <ErrorText>{errorFor("due")}</ErrorText>
          </label>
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
                    value={item.productId}
                    onChange={(e) => pickProduct(index, e.target.value)}
                    className={`${inputClass} flex-1 min-w-0`}
                  >
                    <option value="">Select a product</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.stock} left)
                      </option>
                    ))}
                    {item.productId &&
                      !products.some((p) => p.id === item.productId) && (
                        <option value={item.productId}>{item.name}</option>
                      )}
                  </select>
                  <input
                    type="number"
                    min="1"
                    aria-label={`Quantity ${index + 1}`}
                    className={`${inputClass} !w-20`}
                    {...getFieldProps(`items.${index}.qty`)}
                  />
                  <span className="w-20 text-right text-sm tabular-nums">
                    {formatCurrency(item.price * Number(item.qty))}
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
        <ErrorText>{shortage(values.items)}</ErrorText>

        <p className="mt-4 text-right text-2xl font-bold tabular-nums">
          Total {formatCurrency(total(values.items))}
        </p>
        <FormActions onClose={onClose} label="Save invoice" />
      </form>
    </Modal>
  );
};

export default InvoiceFormModal;
