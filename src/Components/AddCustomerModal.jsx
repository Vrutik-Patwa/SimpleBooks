import FormModal from "./FormModal";
import { customerSchema } from "../../schemas/forms";

const fields = [
  { name: "name", label: "Customer name" },
  { name: "company", label: "Company name" },
  { name: "phone", label: "Phone", type: "tel" },
  { name: "email", label: "Email", type: "email" },
  { name: "balance", label: "Opening balance (₹)", type: "number", initial: 0 },
];

const AddCustomerModal = (props) => (
  <FormModal
    title="Add customer"
    fields={fields}
    schema={customerSchema}
    {...props}
  />
);

export default AddCustomerModal;
