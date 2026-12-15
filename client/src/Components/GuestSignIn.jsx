import { Button, Divider } from "@nextui-org/react";
import { saveSession } from "../routes/auth";
import { useEnterApp } from "../routes/accounts";
import { t } from "../i18n";

const GuestSignIn = () => {
  const enter = useEnterApp();

  const asGuest = (role, name) => {
    saveSession("guest", name);
    enter(role);
  };

  return (
    <>
      <div className="flex items-center gap-3">
        <Divider className="flex-1" />
        <span className="text-tiny text-default-400">{t("or log in as a guest")}</span>
        <Divider className="flex-1" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button
          type="button"
          variant="bordered"
          onPress={() => asGuest("staff", "Guest User")}
        >
          {t("Guest user")}
        </Button>
        <Button
          type="button"
          variant="bordered"
          onPress={() => asGuest("admin", "Guest Admin")}
        >
          {t("Guest admin")}
        </Button>
      </div>
    </>
  );
};

export default GuestSignIn;
