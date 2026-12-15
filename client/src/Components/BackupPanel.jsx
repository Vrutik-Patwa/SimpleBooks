import { useRef, useState } from "react";
import ConfirmModal from "./ConfirmModal";
import { muted, panel } from "./AppLayout";
import { today, useData } from "../context/DataContext";
import { t } from "../i18n";
import { downloadFile } from "../utilities/download";

const button =
  "rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium hover:border-indigo-500 dark:border-slate-700";

const LISTS = ["customers", "suppliers", "products", "invoices"];

// A backup from the server has the business. One from before SimpleBooks had a server has the profile.
const isBackup = (data) =>
  Boolean(data) &&
  LISTS.every((key) => Array.isArray(data[key])) &&
  [data.business, data.profile].some((part) => typeof part === "object" && part !== null);

const BackupPanel = () => {
  const { getBackup, restore, resetDemo, browserData, uploadBrowserData, isAdmin, isGuest } =
    useData();
  const fileInput = useRef(null);
  const [pending, setPending] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmUpload, setConfirmUpload] = useState(false);
  const [message, setMessage] = useState(null);

  const download = async () => {
    try {
      downloadFile(
        `simplebooks-backup-${today()}.json`,
        JSON.stringify(await getBackup(), null, 2),
        "application/json",
      );
    } catch (problem) {
      setMessage({ ok: false, text: problem.message });
    }
  };

  const pickFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = ""; // so choosing the same file again still works
    if (!file) return;

    let backup = null;
    try {
      backup = JSON.parse(await file.text());
    } catch {
      // not JSON, handled below
    }
    if (isBackup(backup)) setPending(backup);
    else setMessage({ ok: false, text: t("That file is not a SimpleBooks backup.") });
  };

  // When a change fails, the server's reason shows at the top of the page instead
  const finished = (worked, text) => setMessage(worked ? { ok: true, text } : null);

  return (
    <section className={`${panel} p-6`}>
      <h2 className="font-semibold">{t("Your data")}</h2>
      <p className={`mt-1 text-sm ${muted}`}>
        {t(
          "Everything is saved on the SimpleBooks server. Download a backup to keep a copy of your own.",
        )}
      </p>

      {message && (
        <p
          role={message.ok ? "status" : "alert"}
          className={`mt-4 rounded-lg px-4 py-3 text-sm ${
            message.ok
              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
              : "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
          }`}
        >
          {message.text}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" onClick={download} className={button}>
          {t("Download backup")}
        </button>
        {isAdmin && (
          <>
            <button
              type="button"
              onClick={() => fileInput.current.click()}
              className={button}
            >
              {t("Restore from file")}
            </button>
            {isGuest && (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className={`${button} text-rose-600 dark:text-rose-400`}
              >
                {t("Reset demo data")}
              </button>
            )}
            <input
              ref={fileInput}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={pickFile}
            />
          </>
        )}
      </div>
      {isAdmin && !isGuest && browserData && (
        <div className="mt-4 rounded-lg border border-slate-200 p-4 dark:border-slate-700">
          <p className={`text-sm ${muted}`}>
            {t("This browser still has the data you saved before SimpleBooks had a server.")}
          </p>
          <button type="button" onClick={() => setConfirmUpload(true)} className={`${button} mt-3`}>
            {t("Upload it to your account")}
          </button>
        </div>
      )}
      {!isAdmin && (
        <p className={`mt-4 text-sm ${muted}`}>
          {t("Only an admin can restore a backup or reset the data.")}
        </p>
      )}

      {pending && (
        <ConfirmModal
          title={t("Restore this backup?")}
          message={t(
            "This replaces all customers, suppliers, stock, invoices and business details with the ones in the file.",
          )}
          confirmLabel={t("Restore")}
          onConfirm={async () => finished(await restore(pending), t("Backup restored."))}
          onClose={() => setPending(null)}
        />
      )}
      {confirmReset && (
        <ConfirmModal
          title={t("Reset demo data?")}
          message={t(
            "This deletes your changes and brings back the sample customers, stock and invoices.",
          )}
          confirmLabel={t("Reset")}
          onConfirm={async () => finished(await resetDemo(), t("The sample data is back."))}
          onClose={() => setConfirmReset(false)}
        />
      )}
      {confirmUpload && (
        <ConfirmModal
          title={t("Upload this browser's data?")}
          message={t(
            "This replaces all customers, suppliers, stock, invoices and business details in your account with the ones saved in this browser.",
          )}
          confirmLabel={t("Upload")}
          onConfirm={async () =>
            finished(await uploadBrowserData(), t("This browser's data is in your account now."))
          }
          onClose={() => setConfirmUpload(false)}
        />
      )}
    </section>
  );
};

export default BackupPanel;
