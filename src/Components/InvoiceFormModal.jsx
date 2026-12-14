import { useFormik } from "formik";
import Modal, { ErrorText, FormActions, inputClass } from "./Modal";
import { useData } from "../context/DataContext";
import { invoiceSchema } from "../schemas/forms";
import { gstTotals } from "../utilities/gst";
import { formatCurrency } from "../utilities/formatCurrency";

let nextKey = 0;
const emptyItem = () => ({
  key: nextKey++,
  productId: "",
  name: "",
  price: 0,
  gstRate: 0,
  hsn: "",
  qty: 1,
});

// Pass "invoice" to edit an existing one
const InvoiceFormModal = ({ invoice, onClose }) => {
  const { customers, products, profile, saveInvoice } = useData();

  // IGST applies when the customer is in another state
  const isInterState = (customerId) => {
    const state = customers.find((c) => c.id === customerId)?.state;
    return Boolean(state && profile.state && state !== profile.state);
  };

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
      const lines = items.map(
        ({ productId, name, price, gstRate, hsn, qty }) => ({
          productId,
          name,
          price,
          gstRate: gstRate ?? 0,
          hsn,
          qty: Number(qty),
        }),
      );
      const found = customers.find((c) => c.id === customerId);
      const interState = isInterState(customerId);
      saveInvoice({
        id: invoice?.id,
        customerId,
        customer: found?.name ?? invoice.customer,
        customerGstin: found?.gstin ?? "",
        customerState: found?.state ?? "",
        interState,
        due,
        items: lines,
        amount: gstTotals(lines, interState).total,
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

  const totals = gstTotals(values.items, isInterState(values.customerId));

  const pickProduct = (index, productId) => {
    const product = products.find((p) => p.id === productId);
    setFieldValue(`items.${index}`, {
      ...values.items[index],
      productId,
      name: product?.name ?? "",
      price: product?.price ?? 0,
      gstRate: product?.gstRate ?? 0,
      hsn: product?.hsn ?? "",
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

        <dl className="mt-4 ml-auto max-w-xs space-y-1 text-sm tabular-nums">
          {[
            ["Taxable amount", totals.taxable],
            ["CGST", totals.cgst],
            ["SGST", totals.sgst],
            ["IGST", totals.igst],
          ]
            .filter(([label, value]) => label === "Taxable amount" || value > 0)
            .map(([label, value]) => (
              <div key={label} className="flex justify-between">
                <dt>{label}</dt>
                <dd>{formatCurrency(value)}</dd>
              </div>
            ))}
          <div className="flex justify-between text-2xl font-bold">
            <dt>Total</dt>
            <dd>{formatCurrency(totals.total)}</dd>
          </div>
        </dl>
        <FormActions onClose={onClose} label="Save invoice" />
      </form>
    </Modal>
  );
};

export default InvoiceFormModal;
