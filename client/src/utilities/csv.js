import { downloadFile } from "./download";
import { t } from "../i18n";

// Spreadsheet apps run a cell that starts like a formula, so those get a leading quote
const FORMULA = /^[=+\-@\t\r]/;

const cell = (value) => {
  let text = String(value ?? "");
  if (typeof value === "string" && FORMULA.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

// The BOM makes Excel read the file as UTF-8, so ₹ and names in other scripts survive
export const downloadCsv = (fileName, rows) =>
  downloadFile(
    fileName,
    `\uFEFF${rows.map((row) => row.map(cell).join(",")).join("\r\n")}`,
    "text/csv;charset=utf-8",
  );

// Quoted cells can hold commas, quotes and line breaks
export const parseCsv = (text) => {
  const rows = [];
  let row = [];
  let value = "";
  let quoted = false;
  const input = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quoted) {
      if (ch !== '"') value += ch;
      else if (input[i + 1] === '"') {
        value += '"';
        i++;
      } else quoted = false;
    } else if (ch === '"' && value === "") {
      quoted = true;
    } else if (ch === ",") {
      row.push(value);
      value = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && input[i + 1] === "\n") i++;
      row.push(value);
      rows.push(row);
      row = [];
      value = "";
    } else {
      value += ch;
    }
  }
  row.push(value);
  rows.push(row);
  return rows.map((r) =>
    r.map((v) => (/^'[=+\-@\t\r]/.test(v) ? v.slice(1) : v)),
  );
};

export const same = (a, b) =>
  String(a ?? "").trim().toLowerCase() === String(b ?? "").trim().toLowerCase();

// "GSTIN (optional)" also matches a column called just "GSTIN"
const plain = (label) => label.replace(/\s*\(.*?\)/g, "").trim();

// For use mid-sentence: "Customer name" becomes "customer name", "SKU" stays
const midSentence = (label) =>
  /^[A-Z][a-z]/.test(label) ? label[0].toLowerCase() + label.slice(1) : label;

// Column names stay in English in every language, because files use English headers
const missingText = (labels) =>
  labels.length > 1
    ? t(
        "This file is missing the {columns} columns. Export a file first to see the columns it needs.",
        { columns: labels.join(", ") },
      )
    : t(
        "This file is missing the {columns} column. Export a file first to see the columns it needs.",
        { columns: labels[0] },
      );

// columns: [{ name, label }], in any order in the file. Row numbers match the spreadsheet.
export const readRows = (rows, columns, required) => {
  const [header = [], ...body] = rows;
  const names = header.map((h) => h.trim().toLowerCase());
  const index = {};
  columns.forEach(({ name, label }) => {
    const at = names.findIndex((n) =>
      [name, label, plain(label)].some((x) => x.toLowerCase() === n),
    );
    if (at >= 0) index[name] = at;
  });
  const missing = columns
    .filter((c) => required.includes(c.name) && !(c.name in index))
    .map((c) => plain(c.label));
  return {
    error: missing.length ? missingText(missing) : "",
    rows: body
      .map((cells, i) => ({
        row: i + 2,
        values: Object.fromEntries(
          Object.entries(index).map(([name, at]) => [
            name,
            (cells[at] ?? "").trim(),
          ]),
        ),
      }))
      .filter(({ values }) => Object.values(values).some(Boolean)),
  };
};

// A column the file leaves out keeps the saved value. An empty cell gets the form's default.
const fieldValue = (field, text, saved) => {
  if (text === undefined) return saved?.[field.name] ?? field.initial ?? "";
  if (text === "") return field.initial ?? "";
  const value = field.type === "number" ? text.replace(/[₹,\s]/g, "") : text;
  if (!field.options) return value;
  const choice = field.options.find((option) => same(option, value));
  if (choice === undefined)
    throw new Error(
      t('{column} "{value}" is not one of the choices', {
        column: plain(field.label),
        value: text,
      }),
    );
  return choice;
};

// Names the field when the message alone doesn't
const describe = (error, fields) => {
  const field = fields.find((f) => f.name === error.path);
  const label = field ? plain(field.label) : "";
  return label && !error.message.toLowerCase().includes(label.toLowerCase())
    ? `${label}: ${error.message}`
    : error.message;
};

// Customers, suppliers and products: one row each, with the form's fields as columns.
// A row updates the saved record with the same matchBy value, otherwise it is added.
export const listCsv = ({ noun, fields, schema, matchBy }) => {
  const keyLabel = midSentence(
    plain(fields.find((f) => f.name === matchBy).label),
  );
  return {
    noun,
    matchHint: t("matched by {column}", { column: keyLabel }),
    write: (records) => [
      fields.map((f) => f.label),
      ...records.map((r) => fields.map((f) => r[f.name] ?? "")),
    ],
    read: (rows, records) => {
      const table = readRows(rows, fields, [matchBy]);
      if (table.error) return { error: table.error };
      const plan = { records: [], added: 0, updated: 0, left: 0, problems: [] };
      const firstRow = {};
      table.rows.forEach(({ row, values }) => {
        const key = values[matchBy].toLowerCase();
        const saved = records.find((r) => same(r[matchBy], key));
        try {
          if (firstRow[key])
            throw new Error(
              t("Same {column} as row {row}", { column: keyLabel, row: firstRow[key] }),
            );
          const record = schema.validateSync(
            Object.fromEntries(
              fields.map((f) => [f.name, fieldValue(f, values[f.name], saved)]),
            ),
          );
          if (key) firstRow[key] = row;
          plan.records.push(saved ? { ...record, id: saved.id } : record);
          plan[saved ? "updated" : "added"]++;
        } catch (error) {
          plan.left++;
          plan.problems.push(
            t("Row {row}: {problem}", { row, problem: describe(error, fields) }),
          );
        }
      });
      return plan;
    },
  };
};
