import { Button, Card, CardBody, CardHeader, Chip, Tabs, Tab } from "@nextui-org/react";
import { Link } from "react-router-dom";
import { t } from "../i18n";

// Sample data only, shown to logged-out visitors. Rows end with whether the status is good news.
const previews = () => [
  {
    id: "dashboard",
    name: t("Dashboard"),
    stats: [
      [t("Sales this month"), "₹2,40,000"],
      [t("Pending payments"), "₹38,500"],
      [t("Collected"), "₹2,01,500"],
    ],
    rows: [
      ["Sharma Traders", "₹14,160", t("Paid"), true],
      ["Mehta Stores", "₹10,030", t("Pending"), false],
    ],
  },
  {
    id: "invoices",
    name: t("Invoices"),
    stats: [
      [t("Invoices sent"), "48"],
      [t("Paid"), "41"],
      [t("Overdue"), "3"],
    ],
    rows: [
      ["INV-1042", "₹14,160", t("Paid"), true],
      ["INV-1043", "₹10,030", t("Pending"), false],
    ],
  },
  {
    id: "inventory",
    name: t("Inventory"),
    stats: [
      [t("Products"), "126"],
      [t("Low stock"), "7"],
      [t("Stock value"), "₹5,10,000"],
    ],
    rows: [
      ["A4 Paper Ream", t("{count} units", { count: 84 }), t("In stock"), true],
      ["Printer Ink", t("{count} units", { count: 3 }), t("Low"), false],
    ],
  },
  {
    id: "customers",
    name: t("Customers"),
    stats: [
      [t("Customers"), "64"],
      [t("New this month"), "5"],
      [t("With dues"), "9"],
    ],
    rows: [
      ["Sharma Traders", t("{amount} due", { amount: "₹0" }), t("Clear"), true],
      ["Mehta Stores", t("{amount} due", { amount: "₹10,030" }), t("Pending"), false],
    ],
  },
];

const features = () => [
  ["🧾", t("Invoicing"), t("Create and share invoices, and track which ones are paid.")],
  ["👥", t("Customers"), t("Keep contact details, history and dues in one place.")],
  ["📦", t("Inventory"), t("See stock levels and spot items that are running low.")],
  ["📊", t("Dashboard"), t("Check sales, payments and stock at a glance.")],
];

const steps = () => [
  [t("Create your account"), t("Sign up and add your business details.")],
  [t("Add customers and products"), t("Enter them once and reuse them on every bill.")],
  [t("Send your first invoice"), t("Your dashboard updates as you work.")],
];

const Features = () => (
  <main className="w-full max-w-6xl mx-auto px-4 py-12 space-y-20">
    {/* Hero */}
    <section className="text-center space-y-4">
      <Chip color="primary" variant="flat">{t("Built for small businesses")}</Chip>
      <h1 className="text-4xl sm:text-5xl font-bold">{t("Your books, made simple")}</h1>
      <p className="text-default-500 max-w-xl mx-auto">
        {t("Invoices, customers and stock in one place. Take a look around before you sign in.")}
      </p>
      <div className="flex justify-center gap-3">
        <Button as={Link} to="/signin" color="primary">{t("Get Started")}</Button>
        <Button as={Link} to="/pricing" variant="bordered">{t("View Pricing")}</Button>
      </div>
    </section>

    {/* Interactive preview */}
    <section className="space-y-4">
      <h2 className="text-2xl font-bold text-center">{t("See it in action")}</h2>
      <p className="text-center text-small text-default-400">{t("Preview with sample data")}</p>
      <Tabs aria-label={t("Product preview")} fullWidth color="primary">
        {previews().map(({ id, name, stats, rows }) => (
          <Tab key={id} title={name}>
            <Card className="p-4">
              <CardBody className="space-y-6">
                <div className="grid sm:grid-cols-3 gap-4">
                  {stats.map(([label, value]) => (
                    <div key={label} className="rounded-large bg-default-100 p-4">
                      <p className="text-small text-default-500">{label}</p>
                      <p className="text-2xl font-bold">{value}</p>
                    </div>
                  ))}
                </div>
                <ul className="divide-y divide-divider">
                  {rows.map(([title, detail, status, good]) => (
                    <li key={title} className="grid grid-cols-3 items-center py-3">
                      <span>{title}</span>
                      <span className="text-center">{detail}</span>
                      <Chip
                        size="sm"
                        variant="flat"
                        color={good ? "success" : "warning"}
                        className="justify-self-end"
                      >
                        {status}
                      </Chip>
                    </li>
                  ))}
                </ul>
              </CardBody>
            </Card>
          </Tab>
        ))}
      </Tabs>
    </section>

    {/* Feature cards */}
    <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {features().map(([icon, title, text]) => (
        <Card key={icon} className="p-2">
          <CardHeader className="flex-col items-start gap-2">
            <span className="text-3xl" aria-hidden="true">{icon}</span>
            <h3 className="text-lg font-semibold">{title}</h3>
          </CardHeader>
          <CardBody className="text-default-500">{text}</CardBody>
        </Card>
      ))}
    </section>

    {/* How it works */}
    <section className="space-y-6 text-center">
      <h2 className="text-2xl font-bold">{t("How it works")}</h2>
      <ol className="grid sm:grid-cols-3 gap-6">
        {steps().map(([title, text], i) => (
          <li key={title} className="space-y-2">
            <Chip color="primary">{i + 1}</Chip>
            <h3 className="font-semibold">{title}</h3>
            <p className="text-default-500">{text}</p>
          </li>
        ))}
      </ol>
    </section>

    {/* Final call to action */}
    <section className="rounded-large bg-primary text-primary-foreground text-center p-10 space-y-4">
      <h2 className="text-2xl font-bold">{t("Ready to simplify your books?")}</h2>
      <Button as={Link} to="/signin" variant="solid" className="bg-background text-foreground">
        {t("Sign In to Start")}
      </Button>
    </section>
  </main>
);

export default Features;
