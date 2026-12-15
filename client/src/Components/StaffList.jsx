import { useState } from "react";
import { useFormik } from "formik";
import ConfirmModal from "./ConfirmModal";
import Modal, { ErrorText, FormActions, inputClass } from "./Modal";
import { useData } from "../context/DataContext";
import { useSession } from "../context/SessionContext";
import { t } from "../i18n";
import { staffSchema } from "../schemas/forms";

const smallButton =
  "rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium hover:border-indigo-500 disabled:opacity-40 dark:border-slate-700";

// For someone added without a password, to choose their own. invite: { member, link, emailed },
// where emailed is null until the app has asked the server to email the link.
const InviteLinkModal = ({ invite, onClose }) => {
  const { profile, newInviteLink } = useData();
  const { user } = useSession();
  const { member } = invite;
  const [link, setLink] = useState(invite.link);
  const [emailed, setEmailed] = useState(invite.emailed);
  const [sending, setSending] = useState(false);
  const [copied, setCopied] = useState(false);
  const address = `${window.location.origin}${link}`;
  const message = t("Join {business} on SimpleBooks: {link}", {
    business: profile.businessName,
    link: address,
  });

  const copy = async () => {
    await navigator.clipboard.writeText(address);
    setCopied(true);
  };

  // Emails a fresh link. The one shown before still works too.
  const email = async () => {
    setSending(true);
    try {
      const fresh = await newInviteLink(member.id, true);
      setLink(fresh.link);
      setEmailed(fresh.emailed);
    } catch {
      setEmailed(false);
    } finally {
      setSending(false);
    }
  };

  // Anyone trying the app is a guest, so the server won't email strangers for them
  const outcome = user?.guest
    ? t("Guests can't send emails, so copy the link or send it on WhatsApp.")
    : emailed === true
      ? t("We've emailed this link to {email}.", { email: member.email })
      : emailed === false
        ? t("The link couldn't be emailed, so copy it or send it on WhatsApp.")
        : null;

  return (
    <Modal title={t("Invite {name}", { name: member.name })} onClose={onClose}>
      <p className="text-sm text-slate-500 dark:text-slate-400">
        {t("Send {name} this link to choose their own password. It works once, for 7 days.", {
          name: member.name,
        })}
      </p>
      {outcome && (
        <p
          role="status"
          className={`mt-3 text-sm ${
            emailed && !user?.guest
              ? "text-emerald-700 dark:text-emerald-400"
              : "text-slate-600 dark:text-slate-300"
          }`}
        >
          {outcome}
        </p>
      )}
      <label className="mt-4 block text-sm font-medium">
        <span className="mb-1 block">{t("Invite link")}</span>
        <input readOnly value={address} onFocus={(e) => e.target.select()} className={inputClass} />
      </label>
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={copy}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          {copied ? t("Copied") : t("Copy link")}
        </button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noreferrer"
          className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium hover:border-indigo-500 dark:border-slate-700"
        >
          {t("Send on WhatsApp")}
        </a>
        {!user?.guest && (
          <button
            type="button"
            onClick={email}
            disabled={sending}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium hover:border-indigo-500 disabled:opacity-40 dark:border-slate-700"
          >
            {emailed ? t("Email it again") : t("Email it to {name}", { name: member.name })}
          </button>
        )}
      </div>
    </Modal>
  );
};

// With a password they can sign in straight away. Without one, the admin gets an invite link,
// which the server also emails when it can.
const AddStaffModal = ({ onAdded, onClose }) => {
  const { addStaff } = useData();
  const formik = useFormik({
    initialValues: { name: "", email: "", role: "staff", password: "" },
    validationSchema: staffSchema,
    onSubmit: async (values, { setFieldError, setStatus }) => {
      setStatus(null);
      try {
        onAdded(await addStaff({ ...values, password: values.password || undefined }));
      } catch (problem) {
        const fields = Object.entries(problem.fields ?? {});
        fields.forEach(([field, message]) => setFieldError(field, message));
        if (fields.length === 0) setStatus(problem.message);
      }
    },
  });
  const { touched, errors, status, getFieldProps, handleSubmit } = formik;
  const field = (name) => ({
    ...getFieldProps(name),
    "aria-invalid": Boolean(touched[name] && errors[name]),
  });
  const error = (name) => touched[name] && errors[name];

  return (
    <Modal title={t("Add staff member")} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        <div className="space-y-4">
          <label className="block text-sm font-medium">
            <span className="mb-1 block">{t("Name")}</span>
            <input autoComplete="off" className={inputClass} {...field("name")} />
            <ErrorText>{error("name")}</ErrorText>
          </label>
          <label className="block text-sm font-medium">
            <span className="mb-1 block">{t("Email")}</span>
            <input type="email" autoComplete="off" className={inputClass} {...field("email")} />
            <ErrorText>{error("email")}</ErrorText>
          </label>
          <label className="block text-sm font-medium">
            <span className="mb-1 block">{t("Role")}</span>
            <select className={inputClass} {...field("role")}>
              <option value="staff">{t("Staff")}</option>
              <option value="admin">{t("Admin")}</option>
            </select>
            <span className="mt-1 block text-xs font-normal text-slate-500 dark:text-slate-400">
              {t("Staff can view and add records. Admins can also change and delete them, and manage the team.")}
            </span>
          </label>
          <label className="block text-sm font-medium">
            <span className="mb-1 block">{t("Password (optional)")}</span>
            <input type="password" autoComplete="new-password" className={inputClass} {...field("password")} />
            <span className="mt-1 block text-xs font-normal text-slate-500 dark:text-slate-400">
              {t("Leave it empty to get an invite link, so they choose their own.")}
            </span>
            <ErrorText>{error("password")}</ErrorText>
          </label>
          {status && (
            <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">
              {status}
            </p>
          )}
        </div>
        <FormActions onClose={onClose} label={t("Add")} />
      </form>
    </Modal>
  );
};

const StaffList = () => {
  const { staff, isAdmin, setStaffRole, newInviteLink, removeStaff } = useData();
  const { user } = useSession();
  const [selected, setSelected] = useState(null);
  const [adding, setAdding] = useState(false);
  const [invite, setInvite] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [notice, setNotice] = useState(null);

  // Staff users see nothing
  if (!isAdmin) return null;

  const adminCount = staff.filter((u) => u.role === "admin").length;
  const makingAdmin = selected?.role === "staff";

  const showInvite = async (member) => {
    setNotice(null);
    try {
      const { link } = await newInviteLink(member.id);
      setInvite({ member, link, emailed: null });
    } catch (problem) {
      setNotice({ ok: false, text: problem.message });
    }
  };

  const added = ({ member, inviteLink, emailed }) => {
    setAdding(false);
    if (inviteLink) setInvite({ member, link: inviteLink, emailed });
    else setNotice({ ok: true, text: t("{name} can sign in now.", { name: member.name }) });
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">{t("Staff")}</h2>
        <button
          type="button"
          onClick={() => {
            setNotice(null);
            setAdding(true);
          }}
          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
        >
          {t("+ Add staff member")}
        </button>
      </div>
      {notice && (
        <p
          role={notice.ok ? "status" : "alert"}
          className={`mt-3 text-sm ${
            notice.ok ? "text-emerald-700 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
          }`}
        >
          {notice.text}
        </p>
      )}
      <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
        {staff.map((u) => {
          const isYou = u.id === user?.id;
          return (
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
              <div className="flex flex-wrap items-center gap-2">
                {!u.joined && !isYou && (
                  <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                    {t("Invited")}
                  </span>
                )}
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium dark:bg-slate-800">
                  {u.role === "admin" ? t("Admin") : t("Staff")}
                </span>
                {!u.joined && !isYou && (
                  <button type="button" onClick={() => showInvite(u)} className={smallButton}>
                    {t("Invite link")}
                  </button>
                )}
                <button
                  type="button"
                  disabled={u.role === "admin" && adminCount === 1}
                  onClick={() => setSelected(u)}
                  className={`${smallButton} w-28`}
                >
                  {u.role === "admin" ? t("Remove admin") : t("Make admin")}
                </button>
                {!isYou && (
                  <button
                    type="button"
                    onClick={() => setRemoving(u)}
                    aria-label={t("Remove {name}", { name: u.name })}
                    className={`${smallButton} text-rose-600 dark:text-rose-400`}
                  >
                    {t("Remove")}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {selected && (
        <ConfirmModal
          title={makingAdmin ? t("Give admin access?") : t("Remove admin access?")}
          message={
            makingAdmin
              ? t("{name} will be able to edit and delete records and manage staff.", {
                  name: selected.name,
                })
              : t("{name} will only be able to view and add records.", {
                  name: selected.name,
                })
          }
          confirmLabel={t("Confirm")}
          onConfirm={() =>
            setStaffRole(selected.id, makingAdmin ? "admin" : "staff")
          }
          onClose={() => setSelected(null)}
        />
      )}
      {adding && <AddStaffModal onAdded={added} onClose={() => setAdding(false)} />}
      {invite && <InviteLinkModal invite={invite} onClose={() => setInvite(null)} />}
      {removing && (
        <ConfirmModal
          title={t("Remove {name}?", { name: removing.name })}
          message={t("{name} won't be able to sign in any more.", { name: removing.name })}
          confirmLabel={t("Remove")}
          onConfirm={() => removeStaff(removing.id)}
          onClose={() => setRemoving(null)}
        />
      )}
    </section>
  );
};

export default StaffList;
