const fs = require('fs');
const path = require('path');
const { getDb } = require('../server/config/db');

const initDB = async () => {
  try {
    console.log('Connecting to SQLite...');
    const db = await getDb();

    console.log('Reading schema.sql...');
    const schemaPath = path.join(__dirname, '../db/schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');

    console.log('Executing schema...');
    // SQLite node wrapper exec runs multiple statements safely
    await db.exec(schema);

    console.log('Database initialized successfully.');
  } catch (error) {
    console.error('Failed to initialize database:', error);
    process.exit(1);
  }
};

initDB();
