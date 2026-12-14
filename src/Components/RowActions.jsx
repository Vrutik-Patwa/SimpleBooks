import { useData } from "../context/DataContext";

// Edit and Delete show for admins only
const RowActions = ({ label, onView, onEdit, onDelete }) => {
  const { isAdmin } = useData();

  return (
    <div className="flex justify-end gap-3 font-medium">
      {onView && (
        <button
          type="button"
          onClick={onView}
          aria-label={`View ${label}`}
          className="text-indigo-600 dark:text-indigo-400"
        >
          View
        </button>
      )}
      {isAdmin && (
        <>
          <button
            type="button"
            onClick={onEdit}
            aria-label={`Edit ${label}`}
            className="text-indigo-600 dark:text-indigo-400"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Delete ${label}`}
            className="text-rose-600 dark:text-rose-400"
          >
            Delete
          </button>
        </>
      )}
    </div>
  );
};

export default RowActions;
