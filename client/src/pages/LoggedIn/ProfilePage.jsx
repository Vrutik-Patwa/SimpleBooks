import { useState } from "react";
import { useFormik } from "formik";
import AppLayout, { muted, panel } from "../../Components/AppLayout";
import { ErrorText, inputClass } from "../../Components/Modal";
import { useData } from "../../context/DataContext";
import { t } from "../../i18n";
import { profileSchema } from "../../schemas/forms";
import { STATES } from "../../utilities/gst";
import StaffList from "../../Components/StaffList";
import BackupPanel from "../../Components/BackupPanel";
import { Initials } from "../../UI/User";
import { useLogOut, useSession } from "../../context/SessionContext";

const fields = () => [
  ["businessName", t("Business name")],
  ["phone", t("Phone")],
  ["email", t("Email")],
  ["gstin", "GSTIN", t("leave empty if not registered")],
  ["upiId", t("UPI ID"), t("shown as a QR code on invoices")],
  ["address", t("Address")],
];

const ProfilePage = () => {
  const { profile, saveProfile, isAdmin } = useData();
  const [saved, setSaved] = useState(false);
  const logOut = useLogOut();
  const { user } = useSession();
  const userName = user?.name ?? "";
  // A guest's address is made up, so it isn't shown
  const userEmail = user?.guest ? null : user?.email;

  const formik = useFormik({
    // Profiles saved before the UPI field existed don't have it
    initialValues: { upiId: "", ...profile },
    enableReinitialize: true,
    validationSchema: profileSchema,
    onSubmit: (values) => {
      saveProfile({
        ...values,
        gstin: values.gstin.trim().toUpperCase(),
        upiId: values.upiId.trim(),
      });
      setSaved(true);
    },
  });

  const error = (name) => formik.touched[name] && formik.errors[name];

  return (
    <AppLayout title={t("Profile")} subtitle={t("Your account and business details")}>
      {saved && (
        <p
          role="status"
          className="rounded-lg bg-emerald-100 px-4 py-3 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
        >
          {t("Profile saved.")}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <section className={`${panel} flex flex-col p-6`}>
          <h2 className="font-semibold">{t("Your account")}</h2>
          <div className="mt-4 flex items-center gap-4">
            <Initials name={userName} className="size-14 text-lg" />
            <div className="min-w-0">
              <p className="truncate font-medium">{userName}</p>
              {userEmail && (
                <p className={`truncate text-sm ${muted}`}>{userEmail}</p>
              )}
              <span className="mt-1 inline-block rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium capitalize dark:bg-slate-800">
                {isAdmin ? t("Admin") : t("Staff")}
              </span>
            </div>
          </div>
          <p className={`mt-4 text-sm ${muted}`}>
            {isAdmin
              ? t("You can edit and delete records and manage staff.")
              : t("You can view and add records.")}
          </p>
          <div className="mt-auto pt-6">
            <button
              type="button"
              onClick={logOut}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium hover:border-indigo-500 dark:border-slate-700"
            >
              {t("Log out")}
            </button>
          </div>
        </section>

        <section className={`${panel} p-6 lg:col-span-2`}>
          <h2 className="font-semibold">{t("Business details")}</h2>
          <p className={`mb-4 text-sm ${muted}`}>
            {t("These details appear on your invoices")}
          </p>
          {isAdmin ? (
            <form
              onSubmit={formik.handleSubmit}
              onChange={() => setSaved(false)}
              noValidate
            >
              <div className="grid sm:grid-cols-2 gap-4">
                {fields().map(([name, label, hint]) => (
                  <label
                    key={name}
                    className={`block text-sm font-medium ${name === "address" ? "sm:col-span-2" : ""}`}
                  >
                    <span className="mb-1 block">
                      {hint ? `${label} (${hint})` : label}
                    </span>
                    <input
                      className={inputClass}
                      {...formik.getFieldProps(name)}
                    />
                    <ErrorText>{error(name)}</ErrorText>
                  </label>
                ))}
                <label className="block text-sm font-medium">
                  <span className="mb-1 block">{t("State")}</span>
                  <select
                    className={inputClass}
                    {...formik.getFieldProps("state")}
                  >
                    <option value="">{t("Select")}</option>
                    {STATES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <ErrorText>{error("state")}</ErrorText>
                </label>
              </div>
              <div className="mt-6 flex justify-end">
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  {t("Save profile")}
                </button>
              </div>
            </form>
          ) : (
            <>
              <dl className="grid gap-4 sm:grid-cols-2">
                {[...fields(), ["state", t("State")]].map(([name, label]) => (
                  <div
                    key={name}
                    className={name === "address" ? "sm:col-span-2" : ""}
                  >
                    <dt className={`text-sm ${muted}`}>{label}</dt>
                    <dd
                      className={`mt-1 ${profile[name] ? "font-medium" : muted}`}
                    >
                      {profile[name] || t("Not added")}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className={`mt-6 text-sm ${muted}`}>
                {t("Only an admin can change these details.")}
              </p>
            </>
          )}
        </section>
      </div>

      <StaffList />
      <BackupPanel />
    </AppLayout>
  );
};

export default ProfilePage;
