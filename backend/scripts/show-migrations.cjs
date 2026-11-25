const dataSource = require('../dist/data-source').default;

async function show() {
  await dataSource.initialize();
  const runner = dataSource.createQueryRunner();
  try {
    // Unlike TypeORM 0.3's migration:show, this never creates the history table.
    const exists = await runner.hasTable('migrations');
    const applied = exists ? await runner.query('SELECT `name` FROM `migrations`') : [];
    console.log(`Applied migration records: ${applied.length}`);
    for (const migration of dataSource.migrations) {
      const name = migration.name || migration.constructor.name;
      console.log(`[${applied.some(row => row.name === name) ? 'X' : ' '}] ${name}`);
    }
    console.log('Read-only status check; no schema changes.');
  } finally {
    await runner.release();
    await dataSource.destroy();
  }
}
show().catch(error => {
  console.error('Migration status check failed:', error.code || error.name);
  process.exitCode = 1;
});
