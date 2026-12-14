import { useState } from "react";
import ConfirmModal from "./ConfirmModal";
import { useData } from "../context/DataContext";

const StaffList = () => {
  const { staff, isAdmin, setStaffRole } = useData();
  const [selected, setSelected] = useState(null);

  // Staff users see nothing
  if (!isAdmin) return null;

  const adminCount = staff.filter((u) => u.role === "admin").length;
  const makingAdmin = selected?.role === "staff";

  return (
    <section className="max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
      <h2 className="font-semibold">Staff</h2>
      <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
        {staff.map((u) => (
          <li
            key={u.id}
            className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
          >
            <div>
              <p className="font-medium">{u.name}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {u.email}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium capitalize dark:bg-slate-800">
                {u.role}
              </span>
              <button
                type="button"
                disabled={u.role === "admin" && adminCount === 1}
                onClick={() => setSelected(u)}
                className="w-28 rounded-lg border border-slate-200 py-1.5 text-xs font-medium hover:border-indigo-500 disabled:opacity-40 dark:border-slate-700"
              >
                {u.role === "admin" ? "Remove admin" : "Make admin"}
              </button>
            </div>
          </li>
        ))}
      </ul>

      {selected && (
        <ConfirmModal
          title={makingAdmin ? "Give admin access?" : "Remove admin access?"}
          message={
            makingAdmin
              ? `${selected.name} will be able to edit and delete records and manage staff.`
              : `${selected.name} will only be able to view and add records.`
          }
          confirmLabel="Confirm"
          onConfirm={() =>
            setStaffRole(selected.id, makingAdmin ? "admin" : "staff")
          }
          onClose={() => setSelected(null)}
        />
      )}
    </section>
  );
};

export default StaffList;
