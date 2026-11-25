// Read-only preflight: connect to the server without selecting a database.
// Print schema metadata only, never credentials or patient records.
const mysql = require('mysql2/promise');

async function checkDatabase() {
  for (const key of ['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USERNAME']) {
    if (!process.env[key]?.trim()) {
      throw new Error(`Set ${key} in backend/.env before checking the database.`);
    }
  }
  if (process.env.DB_PASSWORD === undefined) {
    throw new Error('Set DB_PASSWORD in backend/.env.');
  }
  const port = Number(process.env.DB_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('DB_PORT must be an integer between 1 and 65535.');
  }
  let connection;
  try {
    connection = await mysql.createConnection({
      host: process.env.DB_HOST,
      port,
      user: process.env.DB_USERNAME,
      password: process.env.DB_PASSWORD,
      connectTimeout: 10000,
    });
    const [schemas] = await connection.execute(
      'SELECT SCHEMA_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = ?',
      [process.env.DB_NAME],
    );
    if (schemas.length === 0) {
      throw new Error('Configured database does not exist or is not visible to this MySQL account. Nothing was created.');
    }
    const [tables] = await connection.execute(
      'SELECT TABLE_NAME, TABLE_TYPE FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? ORDER BY TABLE_NAME',
      [process.env.DB_NAME],
    );
    console.log('Configured database exists and is visible to this account.');
    console.log(`Visible tables/views: ${tables.length}`);
    for (const table of tables) {
      console.log(`${table.TABLE_NAME} (${table.TABLE_TYPE})`);
    }
    console.log('Read-only check complete. No tables or data changed.');
  } catch (error) {
    // Driver messages may contain connection details; expose only the error code.
    if (error.code) {
      throw new Error(`MySQL check failed (${error.code}). Check local credentials, permissions, and server availability.`);
    }
    throw error;
  } finally {
    if (connection) await connection.end();
  }
}

checkDatabase().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
