import FeaturePage from "../Components/Feature";
import { t } from "../i18n";

const Customers = () => (
  <FeaturePage
    label={t("Customers")}
    title={t("Know who still has to pay")}
    intro={t(
      "Keep contact details and outstanding balances in one list, before you sign in.",
    )}
    columns={[t("Customer"), t("Balance"), t("Status")]}
    rows={[
      ["Sharma Traders", "₹0", t("Clear")],
      ["Mehta Stores", "₹10,030", t("Pending")],
      ["Rao Electricals", "₹3,776", t("Pending")],
    ]}
    points={[
      [t("Contact details"), t("Name, company and phone, ready when you bill.")],
      [t("Dues"), t("See who owes you before you follow up.")],
      [t("Reuse on invoices"), t("Pick a saved customer instead of typing them again.")],
    ]}
  />
);

export default Customers;
