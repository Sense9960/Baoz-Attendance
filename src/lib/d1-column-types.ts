import type { PrismaD1 } from "@prisma/adapter-d1";

// D1 returns untyped values, so Prisma's adapter guesses: any text that looks like a date is
// typed DateTime, and Prisma then rejects the row when the field is a String. Someone writing
// "2026-12-23 10:00:00" as a note would break every page that shows it. So only the real
// DateTime columns may be typed as such. Keep in step with schema.prisma (tested).
export const DATE_COLUMNS: ReadonlySet<string> = new Set(["createdAt", "updatedAt", "until", "resolvedAt"]);

// ColumnTypeEnum of @prisma/driver-adapter-utils, a transitive package.
const TEXT = 7;
const DATE_TIME = 10;

type Factory = Pick<PrismaD1, "connect">;
type Connection = Awaited<ReturnType<Factory["connect"]>>;
type ResultSet = Awaited<ReturnType<Connection["queryRaw"]>>;

export function fixColumnTypes(result: ResultSet): ResultSet {
  const columnTypes = result.columnTypes.map((type, i) =>
    type === DATE_TIME && !DATE_COLUMNS.has(result.columnNames[i]!) ? TEXT : type,
  );
  return { ...result, columnTypes };
}

function fixQueries<T extends Pick<Connection, "queryRaw">>(queryable: T): T {
  const queryRaw = queryable.queryRaw.bind(queryable);
  queryable.queryRaw = async (query) => fixColumnTypes(await queryRaw(query));
  return queryable;
}

export function withFixedColumnTypes<T extends Factory>(factory: T): T {
  const connect = factory.connect.bind(factory);
  factory.connect = async () => {
    const connection = fixQueries(await connect());
    const startTransaction = connection.startTransaction.bind(connection);
    connection.startTransaction = async (level) => fixQueries(await startTransaction(level));
    return connection;
  };
  return factory;
}
