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
import NavBar from "../Components/NavBar";

// Placeholder prices and limits: replace with your own
const plans = [
  {
    name: "Free",
    monthly: 0,
    yearly: 0,
    tagline: "For trying things out",
    features: ["20 invoices a month", "Up to 25 customers", "Basic dashboard"],
  },
  {
    name: "Pro",
    monthly: 299,
    yearly: 2990,
    tagline: "For growing shops",
    popular: true,
    features: [
      "Unlimited invoices",
      "Unlimited customers",
      "Inventory tracking",
      "Full dashboard",
    ],
  },
  {
    name: "Business",
    monthly: 799,
    yearly: 7990,
    tagline: "For teams",
    features: ["Everything in Pro", "Up to 5 users", "Priority support"],
  },
];

const Pricing = () => {
  const [isYearly, setIsYearly] = useState(false);

  return (
    <div>
      <NavBar />

      <main className="max-w-5xl mx-auto px-4 py-12 space-y-10">
        <section className="text-center space-y-4">
          <h1 className="text-4xl font-bold">Simple pricing</h1>
          <p className="text-default-500">
            Start free and upgrade when you need more.
          </p>
          <Switch isSelected={isYearly} onValueChange={setIsYearly}>
            Bill yearly (2 months free)
          </Switch>
        </section>

        <section className="grid md:grid-cols-3 gap-6 items-stretch">
          {plans.map(
            ({ name, monthly, yearly, tagline, popular, features }) => (
              <Card
                key={name}
                className={`p-4 ${popular ? "border-2 border-primary" : ""}`}
              >
                <CardHeader className="flex-col items-start gap-2">
                  <div className="flex w-full justify-between items-center">
                    <h2 className="text-xl font-semibold">{name}</h2>
                    {popular && (
                      <Chip color="primary" size="sm">
                        Most popular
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
                      /{isYearly ? "year" : "month"}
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
                    to="/signin"
                    color="primary"
                    variant={popular ? "solid" : "bordered"}
                    fullWidth
                  >
                    {monthly === 0 ? "Start for free" : `Choose ${name}`}
                  </Button>
                </CardFooter>
              </Card>
            ),
          )}
        </section>
      </main>
    </div>
  );
};

export default Pricing;
