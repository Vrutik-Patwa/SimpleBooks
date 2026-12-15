import { useState } from "react";
import { Button, Divider } from "@nextui-org/react";
import { useSession } from "../context/SessionContext";
import { t } from "../i18n";

// Each guest gets their own copy of the sample shop on the server
const GuestSignIn = () => {
  const { guest } = useSession();
  const [error, setError] = useState("");

  const asGuest = async (role) => {
    setError("");
    try {
      await guest(role);
    } catch (problem) {
      setError(problem.message);
    }
  };

  return (
    <>
      <div className="flex items-center gap-3">
        <Divider className="flex-1" />
        <span className="text-tiny text-default-400">{t("or log in as a guest")}</span>
        <Divider className="flex-1" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button type="button" variant="bordered" onPress={() => asGuest("staff")}>
          {t("Guest user")}
        </Button>
        <Button type="button" variant="bordered" onPress={() => asGuest("admin")}>
          {t("Guest admin")}
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-small text-danger">
          {error}
        </p>
      )}
    </>
  );
};

export default GuestSignIn;
