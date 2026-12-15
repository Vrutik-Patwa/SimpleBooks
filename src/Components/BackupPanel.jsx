import { useRef, useState } from "react";
import ConfirmModal from "./ConfirmModal";
import { muted, panel } from "./AppLayout";
import { today, useData } from "../context/DataContext";
import { t } from "../i18n";
import { downloadFile } from "../utilities/download";

const button =
  "rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium hover:border-indigo-500 dark:border-slate-700";

const LISTS = ["staff", "customers", "suppliers", "products", "invoices"];

const isBackup = (data) =>
  Boolean(data) &&
  LISTS.every((key) => Array.isArray(data[key])) &&
  typeof data.profile === "object" &&
  data.profile !== null;

// Everything lives in this browser, so a downloaded file is the only backup
const BackupPanel = () => {
  const { getBackup, restore, resetDemo, isAdmin } = useData();
  const fileInput = useRef(null);
  const [pending, setPending] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [message, setMessage] = useState(null);

  const download = () =>
    downloadFile(
      `simplebooks-backup-${today()}.json`,
      JSON.stringify(getBackup(), null, 2),
      "application/json",
    );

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

  return (
    <section className={`${panel} p-6`}>
      <h2 className="font-semibold">{t("Your data")}</h2>
      <p className={`mt-1 text-sm ${muted}`}>
        {t(
          "Everything is saved in this browser only. Download a backup so clearing the browser does not wipe it.",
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
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className={`${button} text-rose-600 dark:text-rose-400`}
            >
              {t("Reset demo data")}
            </button>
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
      {!isAdmin && (
        <p className={`mt-4 text-sm ${muted}`}>
          {t("Only an admin can restore a backup or reset the data.")}
        </p>
      )}

      {pending && (
        <ConfirmModal
          title={t("Restore this backup?")}
          message={t(
            "This replaces all customers, suppliers, stock, invoices, staff and business details with the ones in the file.",
          )}
          confirmLabel={t("Restore")}
          onConfirm={() => {
            restore(pending);
            setMessage({ ok: true, text: t("Backup restored.") });
          }}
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
          onConfirm={() => {
            resetDemo();
            setMessage({ ok: true, text: t("The sample data is back.") });
          }}
          onClose={() => setConfirmReset(false)}
        />
      )}
    </section>
  );
};

export default BackupPanel;
