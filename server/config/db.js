const sqlite3 = require('sqlite3').verbose();
const { open } = require('sqlite');
const path = require('path');

let dbInstance = null;

const getDb = async () => {
  if (dbInstance) {
    return dbInstance;
  }
  
  dbInstance = await open({
    filename: path.join(__dirname, '../../database.sqlite'),
    driver: sqlite3.Database
  });
  
  // Enable foreign keys
  await dbInstance.run('PRAGMA foreign_keys = ON');
  
  return dbInstance;
};

module.exports = {
  getDb
};
