import { Link } from "react-router-dom";
import { useSession } from "../context/SessionContext";
import { t } from "../i18n";

const initials = (name) =>
  name
    .trim()
    .split(/\s+/)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

export const Initials = ({ name, className = "" }) => (
  <span
    aria-hidden="true"
    className={`grid shrink-0 place-items-center rounded-full bg-indigo-600 font-semibold text-white ${className}`}
  >
    {initials(name)}
  </span>
);

const User = () => {
  const { user } = useSession();
  const name = user?.name ?? "User";

  return (
    <Link
      to="/profile"
      title={name}
      aria-label={t("{name}, open profile", { name })}
      className="block rounded-full hover:opacity-90"
    >
      <Initials name={name} className="size-10 text-sm" />
    </Link>
  );
};

export default User;
