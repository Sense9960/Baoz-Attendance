import { Prisma } from "@prisma/client";
import { PrismaD1 } from "@prisma/adapter-d1";
import { describe, expect, it } from "vitest";
import { DATE_COLUMNS, withFixedColumnTypes } from "./d1-column-types";

const TEXT = 7;
const DATE_TIME = 10;

// The adapter's real type guessing, on top of a fake binding that returns one row.
function connect(columns: string[], row: unknown[]) {
  const statement = { bind: () => statement, raw: async () => [columns, row] };
  const binding = { prepare: () => statement } as unknown as ConstructorParameters<typeof PrismaD1>[0];
  return withFixedColumnTypes(new PrismaD1(binding)).connect();
}
const query = { sql: "SELECT", args: [], argTypes: [] };
const columns = ["note", "until"];
const row = ["2026-12-23 10:00:00", "2026-12-23T10:00:00.000+00:00"];

describe("D1 column types", () => {
  it("keeps date-like text as text and real date columns as dates", async () => {
    const result = await (await connect(columns, row)).queryRaw(query);
    expect(result.columnTypes).toEqual([TEXT, DATE_TIME]);
  });

  it("does the same inside a transaction", async () => {
    const result = await (await (await connect(columns, row)).startTransaction()).queryRaw(query);
    expect(result.columnTypes).toEqual([TEXT, DATE_TIME]);
  });

  it("knows every DateTime column of the schema, and no String column shares a name", () => {
    const fields = Prisma.dmmf.datamodel.models.flatMap((model) => model.fields);
    const names = (type: string) => new Set(fields.filter((f) => f.type === type).map((f) => f.name));
    expect(DATE_COLUMNS).toEqual(names("DateTime"));
    expect([...names("String")].filter((name) => DATE_COLUMNS.has(name))).toEqual([]);
  });
});
