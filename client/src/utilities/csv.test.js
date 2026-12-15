import { beforeEach, describe, expect, it, vi } from "vitest";
import { downloadFile } from "./download";
import { downloadCsv, listCsv, parseCsv, readRows } from "./csv";
import { customerSchema } from "../schemas/forms";

vi.mock("./download", () => ({ downloadFile: vi.fn() }));

// What downloadCsv would have saved
const lastFile = () => downloadFile.mock.calls.at(-1)[1];

beforeEach(() => {
  downloadFile.mockClear();
});

describe("parseCsv", () => {
  it("splits rows and cells", () => {
    expect(parseCsv("a,b\r\nc,d")).toEqual([
      ["a", "b"],
      ["c", "d"],
    ]);
  });

  it("keeps commas, quotes and line breaks inside quoted cells", () => {
    expect(parseCsv('name,note\n"Rao, Sons","Said ""urgent""\nCall first"')).toEqual([
      ["name", "note"],
      ["Rao, Sons", 'Said "urgent"\nCall first'],
    ]);
  });

  it("ignores the byte order mark Excel adds", () => {
    expect(parseCsv("\uFEFFname\nAsha")).toEqual([["name"], ["Asha"]]);
  });
});

describe("downloadCsv", () => {
  it("saves a file that parseCsv reads back unchanged", () => {
    const rows = [
      ["Name", "Note", "Amount"],
      ["Rao, Sons", 'Said "urgent"\nCall first', 1200.5],
      ['=HYPERLINK("x")', "-5 units", "@home"],
    ];
    downloadCsv("test.csv", rows);

    expect(downloadFile).toHaveBeenCalledWith(
      "test.csv",
      expect.stringMatching(/^\uFEFF/),
      "text/csv;charset=utf-8",
    );
    expect(parseCsv(lastFile())).toEqual(rows.map((row) => row.map(String)));
  });

  it("stops spreadsheet apps from running text that looks like a formula", () => {
    downloadCsv("test.csv", [["=1+1", "+91 98765 43210", "-5", -5]]);
    expect(lastFile()).toBe("\uFEFF'=1+1,'+91 98765 43210,'-5,-5");
  });
});

describe("readRows", () => {
  const columns = [
    { name: "name", label: "Customer name" },
    { name: "gstin", label: "GSTIN (optional)" },
    { name: "phone", label: "Phone" },
  ];

  it("finds columns by label, by name or by label without the brackets, in any order", () => {
    const { error, rows } = readRows(
      [
        ["phone", "GSTIN", "Customer name"],
        [" 98765 43210 ", "", "Asha"],
      ],
      columns,
      ["name"],
    );
    expect(error).toBe("");
    expect(rows).toEqual([
      { row: 2, values: { name: "Asha", gstin: "", phone: "98765 43210" } },
    ]);
  });

  it("numbers rows the way the spreadsheet does and skips blank ones", () => {
    const { rows } = readRows(
      parseCsv("Customer name\nAsha\n\nRavi\n"),
      columns,
      ["name"],
    );
    expect(rows.map((r) => [r.row, r.values.name])).toEqual([
      [2, "Asha"],
      [4, "Ravi"],
    ]);
  });

  it("names the required columns the file is missing", () => {
    expect(readRows([["Phone"]], columns, ["name", "gstin"]).error).toBe(
      "This file is missing the Customer name, GSTIN columns. Export a file first to see the columns it needs.",
    );
  });
});

describe("listCsv", () => {
  const fields = [
    { name: "name", label: "Customer name" },
    { name: "phone", label: "Phone", type: "tel" },
    { name: "state", label: "State", options: ["Gujarat", "Maharashtra"] },
    { name: "gstin", label: "GSTIN (optional)" },
    { name: "balance", label: "Opening balance (₹)", type: "number", initial: 0 },
  ];
  const customers = listCsv({
    noun: "customer",
    fields,
    schema: customerSchema,
    matchBy: "name",
  });
  const saved = [
    {
      id: "c1",
      name: "Asha Traders",
      phone: "9876543210",
      state: "Gujarat",
      gstin: "",
      balance: 500,
    },
  ];

  it("updates the customer with the same name and adds the rest", () => {
    const plan = customers.read(
      parseCsv(
        "Customer name,Phone,State,Opening balance (₹)\n" +
          'asha traders,98765 43210,maharashtra,"₹1,200"\n' +
          "Ravi Stores,+91 99887 76655,Gujarat,",
      ),
      saved,
    );
    expect(plan).toMatchObject({ added: 1, updated: 1, left: 0, problems: [] });
    // GSTIN isn't in the file, so the saved one stays
    expect(plan.records[0]).toMatchObject({
      id: "c1",
      phone: "98765 43210",
      state: "Maharashtra",
      gstin: "",
      balance: 1200,
    });
    expect(plan.records[1]).toMatchObject({
      name: "Ravi Stores",
      state: "Gujarat",
      balance: 0,
    });
    expect(plan.records[1].id).toBeUndefined();
  });

  it("leaves out rows it can't use and says why", () => {
    const plan = customers.read(
      parseCsv(
        "Customer name,Phone,State\n" +
          "Meera,12345,Gujarat\n" +
          "Kiran,9876543210,Atlantis\n" +
          "Ravi,9876543210,Gujarat\n" +
          "ravi,9123456780,Gujarat",
      ),
      [],
    );
    expect(plan).toMatchObject({ added: 1, updated: 0, left: 3 });
    expect(plan.problems).toEqual([
      "Row 2: Phone: Enter 10 to 15 digits",
      'Row 3: State "Atlantis" is not one of the choices',
      "Row 5: Same customer name as row 4",
    ]);
  });

  it("reads its own export back without changing anything", () => {
    downloadCsv("customers.csv", customers.write(saved));
    const plan = customers.read(parseCsv(lastFile()), saved);
    expect(plan).toMatchObject({ added: 0, updated: 1, left: 0 });
    expect(plan.records[0]).toMatchObject(saved[0]);
  });
});
