import { useState } from "react";
import {
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  Chip,
  Switch,
} from "@nextui-org/react";
import { Link } from "react-router-dom";
import { t } from "../i18n";
import { PLANS } from "../utilities/plans";

const Pricing = () => {
  const [isYearly, setIsYearly] = useState(false);

  return (
      <main className="w-full max-w-5xl mx-auto px-4 py-12 space-y-10">
        <section className="text-center space-y-4">
          <h1 className="text-4xl font-bold">{t("Simple pricing")}</h1>
          <p className="text-default-500">
            {t("Start free and upgrade when you need more.")}
          </p>
          <Switch isSelected={isYearly} onValueChange={setIsYearly}>
            {t("Bill yearly (2 months free)")}
          </Switch>
        </section>

        <section className="grid md:grid-cols-3 gap-6 items-stretch">
          {PLANS.map(
            ({ id, name, monthly, yearly, tagline, popular, features }) => (
              <Card
                key={id}
                className={`p-4 ${popular ? "border-2 border-primary" : ""}`}
              >
                <CardHeader className="flex-col items-start gap-2">
                  <div className="flex w-full justify-between items-center">
                    <h2 className="text-xl font-semibold">{name}</h2>
                    {popular && (
                      <Chip color="primary" size="sm">
                        {t("Most popular")}
                      </Chip>
                    )}
                  </div>
                  <p className="text-small text-default-500">{tagline}</p>
                  <p>
                    <span className="text-4xl font-bold">
                      ₹{(isYearly ? yearly : monthly).toLocaleString("en-IN")}
                    </span>
                    <span className="text-default-500">
                      {" "}
                      /{isYearly ? t("year") : t("month")}
                    </span>
                  </p>
                </CardHeader>
                <CardBody>
                  <ul className="space-y-2">
                    {features.map((feature) => (
                      <li key={feature}>✓ {feature}</li>
                    ))}
                  </ul>
                </CardBody>
                <CardFooter>
                  <Button
                    as={Link}
                    to="/signup"
                    color="primary"
                    variant={popular ? "solid" : "bordered"}
                    fullWidth
                  >
                    {monthly === 0 ? t("Start for free") : t("Choose {plan}", { plan: name })}
                  </Button>
                </CardFooter>
              </Card>
            ),
          )}
        </section>
      </main>
  );
};

export default Pricing;
