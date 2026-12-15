import FeaturePage from "../Components/Feature";
import { t } from "../i18n";

const Inventory = () => (
  <FeaturePage
    label={t("Inventory")}
    title={t("Stay on top of your stock")}
    intro={t("See what you have and what is running low before you run out.")}
    columns={[t("Product"), t("In stock"), t("Status")]}
    rows={[
      ["A4 Paper Ream", "84", t("In stock")],
      ["Printer Ink", "3", t("Low")],
      ["Stapler", "0", t("Out of stock")],
    ]}
    points={[
      [t("Stock levels"), t("Check the quantity of every product at a glance.")],
      [t("Low stock"), t("Spot items that need to be reordered.")],
      [t("Ready for billing"), t("Pick saved products while making an invoice.")],
    ]}
  />
);

export default Inventory;
