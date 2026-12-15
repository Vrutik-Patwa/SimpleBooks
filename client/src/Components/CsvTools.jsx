import { useRef, useState } from "react";
import Modal from "./Modal";
import { muted } from "./AppLayout";
import { today, useData } from "../context/DataContext";
import { t } from "../i18n";
import { downloadCsv, parseCsv } from "../utilities/csv";

const button =
  "rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:border-indigo-500 dark:border-slate-700";

// "1 invoice", "3 invoices"
const counted = (count, noun) => {
  const one = count === 1;
  return {
    customer: one ? t("{count} customer", { count }) : t("{count} customers", { count }),
    supplier: one ? t("{count} supplier", { count }) : t("{count} suppliers", { count }),
    product: one ? t("{count} product", { count }) : t("{count} products", { count }),
    invoice: one ? t("{count} invoice", { count }) : t("{count} invoices", { count }),
  }[noun];
};

// type: "customers", "suppliers", "products" or "invoices". format: from listCsv or invoiceCsv.
// Anyone can export. Only an admin can import, after seeing what the file would change.
const CsvTools = ({ type, format }) => {
  const data = useData();
  const records = data[type];
  const { noun } = format;
  const fileInput = useRef(null);
  const [plan, setPlan] = useState(null);
  const [done, setDone] = useState(false);
  const title = {
    customer: t("Import customers"),
    supplier: t("Import suppliers"),
    product: t("Import products"),
    invoice: t("Import invoices"),
  }[noun];

  const pickFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = ""; // so choosing the same file again still works
    if (!file) return;
    setDone(false);
    setPlan(
      /\.xlsx?$/i.test(file.name)
        ? {
            error: t(
              "This is an Excel file. In Excel, use File > Save As, choose CSV, then import that file.",
            ),
          }
        : format.read(parseCsv(await file.text()), records),
    );
  };

  const canImport = plan?.records?.length > 0 && !done;

  return (
    <div className="flex gap-2">
      {data.isAdmin && (
        <>
          <button
            type="button"
            onClick={() => fileInput.current.click()}
            className={button}
          >
            {t("Import CSV")}
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".csv,text/csv"
            hidden
            onChange={pickFile}
          />
        </>
      )}
      <button
        type="button"
        onClick={() =>
          downloadCsv(`simplebooks-${noun}s-${today()}.csv`, format.write(records))
        }
        className={button}
      >
        {t("Export CSV")}
      </button>

      {plan && (
        <Modal title={title} onClose={() => setPlan(null)}>
          <div className="space-y-3 text-sm">
            {plan.error ? (
              <p role="alert">{plan.error}</p>
            ) : done ? (
              <p role="status">
                {t("Imported {records}: {added} new, {updated} updated.", {
                  records: counted(plan.records.length, noun),
                  added: plan.added,
                  updated: plan.updated,
                })}
              </p>
            ) : (
              <>
                <ul className="list-disc space-y-1 pl-5">
                  {plan.added > 0 && (
                    <li>
                      {t("{records} will be added", {
                        records: counted(plan.added, noun),
                      })}
                    </li>
                  )}
                  {plan.updated > 0 && (
                    <li>
                      {t("{records} will be updated ({hint})", {
                        records: counted(plan.updated, noun),
                        hint: format.matchHint,
                      })}
                    </li>
                  )}
                  {plan.records.length === 0 && (
                    <li>{t("Nothing in this file can be imported")}</li>
                  )}
                </ul>
                {plan.left > 0 && (
                  <div>
                    <p className="font-medium">
                      {t("{records} left out:", { records: counted(plan.left, noun) })}
                    </p>
                    <ul className={`mt-1 list-disc space-y-1 pl-5 ${muted}`}>
                      {plan.problems.slice(0, 5).map((problem) => (
                        <li key={problem}>{problem}</li>
                      ))}
                      {plan.problems.length > 5 && (
                        <li>
                          {t("and {count} more", { count: plan.problems.length - 5 })}
                        </li>
                      )}
                    </ul>
                  </div>
                )}
                {format.note && <p className={muted}>{format.note}</p>}
              </>
            )}
          </div>
          <div className="mt-6 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setPlan(null)}
              className="rounded-lg px-4 py-2 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {canImport ? t("Cancel") : t("Close")}
            </button>
            {canImport && (
              <button
                type="button"
                onClick={() => {
                  data.importRecords(type, plan.records);
                  setDone(true);
                }}
                className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                {t("Import {records}", { records: counted(plan.records.length, noun) })}
              </button>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
};

export default CsvTools;
