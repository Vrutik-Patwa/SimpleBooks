import { t } from "../i18n";

const cardData = () => [
  {
    img: "images/Invoice.png",
    text: t("Invoice Tracking"),
    body: t(
      "Generate and send invoices, monitor status in real-time, and automate payment reminders for timely collections. Simplify invoicing and maintain accurate records easily.",
    ),
  },
  {
    img: "images/Inventory.png",
    text: t("Inventory Tracking"),
    body: t(
      "Monitor stock levels in real-time, receive low-stock alerts, and streamline reordering to avoid stockouts. Efficiently manage inventory with barcode scanning and detailed reports.",
    ),
  },
  {
    img: "images/Sales-Analysis.jpeg",
    text: t("Sales Analysis"),
    body: t(
      "Gain insights into sales trends, identify top-performing products and customers, and track key metrics. Use detailed reports to make data-driven decisions and boost profitability.",
    ),
  },
];

export default cardData;
