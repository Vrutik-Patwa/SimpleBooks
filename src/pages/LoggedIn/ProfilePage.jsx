import { useState } from "react";
import { useFormik } from "formik";
import AppLayout, { muted, panel } from "../../Components/AppLayout";
import { ErrorText, inputClass } from "../../Components/Modal";
import { useData } from "../../context/DataContext";
import { profileSchema } from "../../schemas/forms";
import { STATES } from "../../utilities/gst";
import StaffList from "../../Components/StaffList";

const fields = [
  ["businessName", "Business name"],
  ["phone", "Phone"],
  ["email", "Email"],
  ["gstin", "GSTIN (leave empty if not registered)"],
  ["address", "Address"],
];

const ProfilePage = () => {
  const { profile, saveProfile, role, setRole, isAdmin } = useData();
  const [saved, setSaved] = useState(false);

  const formik = useFormik({
    initialValues: profile,
    enableReinitialize: true,
    validationSchema: profileSchema,
    onSubmit: (values) => {
      saveProfile({ ...values, gstin: values.gstin.trim().toUpperCase() });
      setSaved(true);
    },
  });

  const error = (name) => formik.touched[name] && formik.errors[name];

  return (
    <AppLayout
      title="Business profile"
      subtitle="These details appear on your invoices"
    >
      {saved && (
        <p
          role="status"
          className="rounded-lg bg-emerald-100 px-4 py-3 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
        >
          Profile saved.
        </p>
      )}

      <form
        onSubmit={formik.handleSubmit}
        onChange={() => setSaved(false)}
        noValidate
        className={`${panel} max-w-2xl p-6`}
      >
        <fieldset
          disabled={!isAdmin}
          className="grid sm:grid-cols-2 gap-4 disabled:opacity-60"
        >
          {fields.map(([name, label]) => (
            <label
              key={name}
              className={`block text-sm font-medium ${name === "address" ? "sm:col-span-2" : ""}`}
            >
              <span className="mb-1 block">{label}</span>
              <input className={inputClass} {...formik.getFieldProps(name)} />
              <ErrorText>{error(name)}</ErrorText>
            </label>
          ))}
          <label className="block text-sm font-medium">
            <span className="mb-1 block">State</span>
            <select className={inputClass} {...formik.getFieldProps("state")}>
              <option value="">Select</option>
              {STATES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <ErrorText>{error("state")}</ErrorText>
          </label>
        </fieldset>

        {isAdmin ? (
          <div className="mt-6 flex justify-end">
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Save profile
            </button>
          </div>
        ) : (
          <p className={`mt-4 text-sm ${muted}`}>
            Only an admin can change these details.
          </p>
        )}
      </form>

      {/* Remove this block once real login provides the role */}
      {/* <div className={`${panel} max-w-2xl p-6`}>
        <label className="block text-sm font-medium">
          Preview as (testing only)
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className={`${inputClass} mt-1`}
          >
            <option value="admin">Admin</option>
            <option value="staff">Staff</option>
          </select>
        </label> */}
      {/* </div> */}
      <StaffList />
    </AppLayout>
  );
};

export default ProfilePage;
