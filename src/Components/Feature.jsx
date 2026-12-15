import { Button, Card, CardBody, Chip } from "@nextui-org/react";
import { Link } from "react-router-dom";
import { t } from "../i18n";

// Shared layout for the logged-out product pages
const FeaturePage = ({ label, title, intro, columns, rows, points }) => (
  <main className="w-full max-w-5xl mx-auto px-4 py-12 space-y-16">
    <section className="text-center space-y-4">
      <Chip color="primary" variant="flat">
        {label}
      </Chip>
      <h1 className="text-4xl font-bold">{title}</h1>
      <p className="text-default-500 max-w-xl mx-auto">{intro}</p>
      <div className="flex justify-center gap-3">
        <Button as={Link} to="/signin" color="primary">
          {t("Get Started")}
        </Button>
        <Button as={Link} to="/pricing" variant="bordered">
          {t("View Pricing")}
        </Button>
      </div>
    </section>

    <section className="space-y-3">
      <p className="text-center text-small text-default-400">
        {t("Preview with sample data")}
      </p>
      <Card>
        <CardBody className="overflow-x-auto p-4">
          <table className="w-full min-w-[300px] text-left">
            <thead>
              <tr className="text-small text-default-500 border-b border-divider">
                {columns.map((column) => (
                  <th key={column} className="py-2 font-medium">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row[0]}
                  className="border-b border-divider last:border-0"
                >
                  {row.map((cell, i) => (
                    <td key={columns[i]} className="py-3">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </CardBody>
      </Card>
    </section>

    <section className="grid sm:grid-cols-3 gap-4">
      {points.map(([heading, text]) => (
        <Card key={heading}>
          <CardBody className="gap-2 p-5">
            <h2 className="text-lg font-semibold">{heading}</h2>
            <p className="text-default-500">{text}</p>
          </CardBody>
        </Card>
      ))}
    </section>
  </main>
);

export default FeaturePage;
