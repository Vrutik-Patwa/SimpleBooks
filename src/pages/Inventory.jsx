import FeaturePage from "../Components/Feature";

const Inventory = () => (
  <FeaturePage
    label="Inventory"
    title="Stay on top of your stock"
    intro="See what you have and what is running low before you run out."
    columns={["Product", "In stock", "Status"]}
    rows={[
      ["A4 Paper Ream", "84", "In stock"],
      ["Printer Ink", "3", "Low"],
      ["Stapler", "0", "Out of stock"],
    ]}
    points={[
      ["Stock levels", "Check the quantity of every product at a glance."],
      ["Low stock", "Spot items that need to be reordered."],
      ["Ready for billing", "Pick saved products while making an invoice."],
    ]}
  />
);

export default Inventory;
