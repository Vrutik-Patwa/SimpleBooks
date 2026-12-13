import {
  Button,
  Card,
  CardBody,
  CardHeader,
  Chip,
  Tabs,
  Tab,
} from "@nextui-org/react";
import { Link } from "react-router-dom";

// Sample data only, shown to logged-out visitors
const previews = {
  Dashboard: {
    stats: [
      ["Sales this month", "₹2,40,000"],
      ["Pending payments", "₹38,500"],
      ["Expenses", "₹91,200"],
    ],
    rows: [
      ["Sharma Traders", "₹12,000", "Paid"],
      ["Mehta Stores", "₹8,500", "Pending"],
    ],
  },
  Invoices: {
    stats: [
      ["Invoices sent", "48"],
      ["Paid", "41"],
      ["Overdue", "3"],
    ],
    rows: [
      ["INV-1042", "₹12,000", "Paid"],
      ["INV-1043", "₹8,500", "Pending"],
    ],
  },
  Inventory: {
    stats: [
      ["Products", "126"],
      ["Low stock", "7"],
      ["Stock value", "₹5,10,000"],
    ],
    rows: [
      ["A4 Paper Ream", "84 units", "In stock"],
      ["Printer Ink", "3 units", "Low"],
    ],
  },
  Customers: {
    stats: [
      ["Customers", "64"],
      ["New this month", "5"],
      ["With dues", "9"],
    ],
    rows: [
      ["Sharma Traders", "₹0 due", "Clear"],
      ["Mehta Stores", "₹8,500 due", "Pending"],
    ],
  },
};

const features = [
  [
    "🧾",
    "Invoicing",
    "Create and share invoices, and track which ones are paid.",
  ],
  ["👥", "Customers", "Keep contact details, history and dues in one place."],
  ["📦", "Inventory", "See stock levels and spot items that are running low."],
  [
    "📊",
    "Dashboard",
    "Check sales, expenses and pending payments at a glance.",
  ],
];

const steps = [
  ["Create your account", "Sign up and add your business details."],
  [
    "Add customers and products",
    "Enter them once and reuse them on every bill.",
  ],
  ["Send your first invoice", "Your dashboard updates as you work."],
];

const good = ["Paid", "In stock", "Clear"];

const Features = () => (
  <main className="max-w-6xl mx-auto px-4 py-12 space-y-20">
    {/* Hero */}
    <section className="text-center space-y-4">
      <Chip color="primary" variant="flat">
        Built for small businesses
      </Chip>
      <h1 className="text-4xl sm:text-5xl font-bold">
        Your books, made simple
      </h1>
      <p className="text-default-500 max-w-xl mx-auto">
        Invoices, customers and stock in one place. Take a look around before
        you sign in.
      </p>
      <div className="flex justify-center gap-3">
        <Button as={Link} to="/signin" color="primary">
          Get Started
        </Button>
        <Button as={Link} to="/pricing" variant="bordered">
          View Pricing
        </Button>
      </div>
    </section>

    {/* Interactive preview */}
    <section className="space-y-4">
      <h2 className="text-2xl font-bold text-center">See it in action</h2>
      <p className="text-center text-small text-default-400">
        Preview with sample data
      </p>
      <Tabs aria-label="Product preview" fullWidth color="primary">
        {Object.entries(previews).map(([name, { stats, rows }]) => (
          <Tab key={name} title={name}>
            <Card className="p-4">
              <CardBody className="space-y-6">
                <div className="grid sm:grid-cols-3 gap-4">
                  {stats.map(([label, value]) => (
                    <div
                      key={label}
                      className="rounded-large bg-default-100 p-4"
                    >
                      <p className="text-small text-default-500">{label}</p>
                      <p className="text-2xl font-bold">{value}</p>
                    </div>
                  ))}
                </div>
                <ul className="divide-y divide-divider">
                  {rows.map(([title, detail, status]) => (
                    <li
                      key={title}
                      className="grid grid-cols-3 items-center py-3"
                    >
                      <span>{title}</span>
                      <span className="text-center">{detail}</span>
                      <Chip
                        size="sm"
                        variant="flat"
                        color={good.includes(status) ? "success" : "warning"}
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
      {features.map(([icon, title, text]) => (
        <Card key={title} className="p-2">
          <CardHeader className="flex-col items-start gap-2">
            <span className="text-3xl" aria-hidden="true">
              {icon}
            </span>
            <h3 className="text-lg font-semibold">{title}</h3>
          </CardHeader>
          <CardBody className="text-default-500">{text}</CardBody>
        </Card>
      ))}
    </section>

    {/* How it works */}
    <section className="space-y-6 text-center">
      <h2 className="text-2xl font-bold">How it works</h2>
      <ol className="grid sm:grid-cols-3 gap-6">
        {steps.map(([title, text], i) => (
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
      <h2 className="text-2xl font-bold">Ready to simplify your books?</h2>
      <Button
        as={Link}
        to="/signin"
        variant="solid"
        className="bg-background text-foreground"
      >
        Sign In to Start
      </Button>
    </section>
  </main>
);

export default Features;
