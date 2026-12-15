import { useData } from "../context/DataContext";
import { t } from "../i18n";

// Edit and Delete show for admins only
const RowActions = ({
  label,
  onView,
  viewLabel = t("View"),
  viewName = t("View {name}", { name: label }),
  onEdit,
  onDelete,
}) => {
  const { isAdmin } = useData();

  return (
    <div className="flex justify-end gap-3 font-medium">
      {onView && (
        <button
          type="button"
          onClick={onView}
          aria-label={viewName}
          className="text-indigo-600 dark:text-indigo-400"
        >
          {viewLabel}
        </button>
      )}
      {isAdmin && (
        <>
          <button
            type="button"
            onClick={onEdit}
            aria-label={t("Edit {name}", { name: label })}
            className="text-indigo-600 dark:text-indigo-400"
          >
            {t("Edit")}
          </button>
          <button
            type="button"
            onClick={onDelete}
            aria-label={t("Delete {name}", { name: label })}
            className="text-rose-600 dark:text-rose-400"
          >
            {t("Delete")}
          </button>
        </>
      )}
    </div>
  );
};

export default RowActions;
