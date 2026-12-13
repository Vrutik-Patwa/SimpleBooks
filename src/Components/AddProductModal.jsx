import FormModal from "./FormModal";
import { productSchema } from "../../schemas/forms";

const fields = [
  { name: "name", label: "Product name" },
  { name: "sku", label: "SKU" },
  { name: "price", label: "Price (₹)", type: "number" },
  { name: "stock", label: "Quantity in stock", type: "number" },
  { name: "min", label: "Low stock alert at", type: "number", initial: 5 },
];

const AddProductModal = (props) => (
  <FormModal
    title="Add product"
    fields={fields}
    schema={productSchema}
    {...props}
  />
);

export default AddProductModal;
