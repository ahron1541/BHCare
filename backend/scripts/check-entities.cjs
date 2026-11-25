const assert = require('node:assert/strict');
const dataSource = require('../dist/data-source').default;
const { InitialBhcare1795651200000 } = require('../dist/migrations/1795651200000-InitialBhcare');

async function check() {
  for (const option of ['synchronize', 'dropSchema', 'migrationsRun']) {
    assert.equal(dataSource.options[option], false);
  }
  await dataSource.initialize();
  try {
    const expected = {
      users: ['UserID', 'FullName', 'Email', 'PhoneNumber', 'PasswordHash', 'Role'],
      services: ['ServiceID', 'ServiceName'],
      schedules: ['ScheduleID', 'ServiceID', 'ScheduleDate', 'ScheduleTime', 'ScheduleStatus'],
      appointments: ['AppointmentID', 'UserID', 'ScheduleID', 'AppointmentStatus', 'DateBooked'],
      notifications: ['NotificationID', 'AppointmentID', 'NotificationType', 'SentAt'],
    };
    assert.equal(dataSource.entityMetadatas.length, 5);
    for (const [table, names] of Object.entries(expected)) {
      const metadata = dataSource.entityMetadatas.find(m => m.tableName === table);
      assert.ok(metadata, table);
      assert.deepEqual(metadata.columns.map(c => c.databaseName).sort(), [...names].sort());
      assert.equal(metadata.primaryColumns.length, 1);
      assert.equal(metadata.primaryColumns[0].isGenerated, true);
      assert.equal(metadata.primaryColumns[0].type, 'int');
      assert.ok(metadata.columns.every(c => !c.isNullable));
    }
    const keys = dataSource.entityMetadatas.flatMap(m => m.foreignKeys);
    assert.equal(keys.length, 4);
    assert.ok(keys.every(k => k.onDelete === 'RESTRICT' && k.onUpdate === 'RESTRICT'));
    const users = dataSource.getMetadata('users');
    assert.equal(users.findColumnWithPropertyName('passwordHash').isSelect, false);
    assert.ok(users.indices.some(i => i.isUnique && i.columns[0].databaseName === 'Email'));

    // Only log the live schema difference; never execute its SQL.
    const preview = await dataSource.driver.createSchemaBuilder().log();
    assert.equal(preview.upQueries.filter(q => q.query.startsWith('CREATE TABLE')).length, 5,
      'This preparation check expects the five application tables to be absent.');
    const migration = new InitialBhcare1795651200000();
    const captured = [];
    // Fake query runner: migration SQL is captured in memory, not sent to MySQL.
    await migration.up({ hasTable: async () => false, query: async sql => captured.push(sql) });
    assert.deepEqual(captured, preview.upQueries.map(q => q.query));
    for (const existing of Object.keys(expected)) {
      let writes = 0;
      await assert.rejects(migration.up({
        hasTable: async name => name === existing,
        query: async () => { writes++; },
      }), /already exists/);
      assert.equal(writes, 0);
    }
    const drops = [];
    await migration.down({ dropTable: async table => drops.push(table) });
    assert.deepEqual(drops, ['notifications', 'appointments', 'schedules', 'services', 'users']);
    console.log('PASS: five entity mappings, four restricted foreign keys, unique email, hidden password selection, and disabled automatic schema changes.');
    console.log('PASS: migration SQL matches the read-only schema preview; existing-table guards prevent all application DDL; reverse order checked using a fake runner.');
    console.log('No migration SQL was executed. Database write behavior remains untested until approval.');
  } finally { await dataSource.destroy(); }
}
check().catch(error => {
  console.error('Entity check failed:', error.code || error.name);
  process.exitCode = 1;
});
