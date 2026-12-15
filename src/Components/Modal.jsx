import { useEffect, useRef } from "react";
import { t } from "../i18n";

export const inputClass =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 aria-[invalid=true]:border-rose-500 dark:border-slate-700 dark:bg-slate-900";

export const ErrorText = ({ children }) =>
  children ? (
    <span className="mt-1 block text-xs font-normal text-rose-600 dark:text-rose-400">
      {children}
    </span>
  ) : null;

export const FormActions = ({ onClose, label }) => (
  <div className="mt-6 flex justify-end gap-3">
    <button
      type="button"
      onClick={onClose}
      className="rounded-lg px-4 py-2 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
    >
      {t("Cancel")}
    </button>
    <button
      type="submit"
      className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
    >
      {label}
    </button>
  </div>
);

// Native dialog: traps focus and closes with Esc
const Modal = ({ title, onClose, children }) => {
  const ref = useRef(null);

  useEffect(() => {
    if (!ref.current.open) ref.current.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-label={title}
      className="!m-auto w-[calc(100%-2rem)] max-w-xl rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl backdrop:bg-slate-950/60 backdrop:backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
    >
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-bold font-spaceGrotesk">{title}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("Close")}
          className="size-8 rounded-full text-xl hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          ×
        </button>
      </div>
      {children}
    </dialog>
  );
};

export default Modal;
