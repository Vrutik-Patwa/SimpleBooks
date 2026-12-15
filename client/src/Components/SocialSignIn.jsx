import { useEffect, useState } from "react";
import { Button, Divider } from "@nextui-org/react";
import { GitHubIcon, GoogleIcon, XIcon } from "../Icons/BrandIcons";
import { api } from "../api";
import { t } from "../i18n";

const PROVIDERS = [
  { id: "google", name: "Google", Icon: GoogleIcon },
  { id: "x", name: "X", Icon: XIcon },
  { id: "github", name: "GitHub", Icon: GitHubIcon },
];

// The server does the signing in. The browser goes to the provider's own page and comes back
// into the app, or to a page for naming the company when it's someone's first time.
const SocialSignIn = ({ label }) => {
  const [available, setAvailable] = useState([]);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    api.providers().then(setAvailable, () => setAvailable([]));
  }, []);

  const choose = ({ id, name }) => {
    if (available.includes(id)) window.location.assign(`/api/auth/external/${id}`);
    else setNotice(t("Signing in with {name} isn't set up on this server yet.", { name }));
  };

  return (
    <>
      <div className="flex items-center gap-3">
        <Divider className="flex-1" />
        <span className="text-tiny text-default-400">{label}</span>
        <Divider className="flex-1" />
      </div>
      <div className="grid grid-cols-3 gap-3">
        {PROVIDERS.map((provider) => (
          <Button
            key={provider.id}
            variant="bordered"
            className="min-w-0 gap-1.5 px-2"
            aria-label={t("Continue with {name}", { name: provider.name })}
            startContent={<provider.Icon className="shrink-0 text-lg" />}
            onPress={() => choose(provider)}
          >
            <span className="max-[359px]:hidden">{provider.name}</span>
          </Button>
        ))}
      </div>
      {notice && (
        <p role="status" className="text-small text-default-500">
          {notice}
        </p>
      )}
    </>
  );
};

export default SocialSignIn;
