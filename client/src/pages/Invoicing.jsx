import FeaturePage from "../Components/Feature";
import { t } from "../i18n";

const Invoicing = () => (
  <FeaturePage
    label={t("Invoices")}
    title={t("Send a bill and see who has paid")}
    intro={t("Create invoices and follow which ones are paid, pending, or overdue.")}
    columns={[t("Invoice"), t("Amount"), t("Status")]}
    rows={[
      ["INV-1042", "₹14,160", t("Paid")],
      ["INV-1043", "₹10,030", t("Pending")],
      ["INV-1041", "₹3,776", t("Overdue")],
    ]}
    points={[
      [t("Create invoices"), t("Add a customer and products, then send the bill.")],
      [t("Track payment"), t("See what is paid, pending, or overdue.")],
      [t("GST included"), t("Tax is calculated from the rate on each product.")],
    ]}
  />
);

export default Invoicing;
