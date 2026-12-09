import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  /**
   * One static query, no dynamic SQL built in JavaScript.
   *
   * Counting rows per table needs the table name as an *identifier*, and SQL only
   * parameterises values. Rather than interpolate it here, the quoting is done inside
   * Postgres by `format('%I')` and the per-table count is run by `query_to_xml`. The
   * statement below is a constant, so there is nothing for a caller to influence — and
   * it costs one round trip instead of one per table.
   */
  const tables = await prisma.$queryRaw`
    SELECT
      t.table_name AS name,
      (xpath(
        '/row/cnt/text()',
        query_to_xml(
          format('SELECT count(*) AS cnt FROM %I.%I', t.table_schema, t.table_name),
          false, true, ''
        )
      ))[1]::text::bigint AS row_count
    FROM information_schema.tables t
    WHERE t.table_schema = 'public' AND t.table_type = 'BASE TABLE'
    ORDER BY t.table_name
  `;

  console.log(`Tables in public schema: ${tables.length}`);
  for (const t of tables) {
    console.log(`  ${t.name}: ${t.row_count} row(s)`);
  }

  // _prisma_migrations is a table in the public schema, not a schema of its own.
  const hasMigrations = tables.some((t) => t.name === '_prisma_migrations');
  console.log(`_prisma_migrations table present: ${hasMigrations}`);

  if (hasMigrations) {
    const applied = await prisma.$queryRaw`
      SELECT migration_name, finished_at FROM "_prisma_migrations" ORDER BY started_at
    `;
    for (const m of applied) {
      console.log(`  - ${m.migration_name} (finished: ${m.finished_at})`);
    }
  }
}

main()
  .catch((e) => {
    console.error('ERROR:', e.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
