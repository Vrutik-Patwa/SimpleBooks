import Modal from "./Modal";
import { t } from "../i18n";

const ConfirmModal = ({
  title,
  message,
  confirmLabel = t("Delete"),
  onConfirm,
  onClose,
}) => (
  <Modal title={title} onClose={onClose}>
    <p className="text-sm">{message}</p>
    <div className="mt-6 flex justify-end gap-3">
      <button
        type="button"
        onClick={onClose}
        className="rounded-lg px-4 py-2 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
      >
        {t("Cancel")}
      </button>
      <button
        type="button"
        onClick={() => {
          onConfirm();
          onClose();
        }}
        className="rounded-lg bg-rose-600 px-5 py-2 text-sm font-semibold text-white hover:bg-rose-700"
      >
        {confirmLabel}
      </button>
    </div>
  </Modal>
);

export default ConfirmModal;
