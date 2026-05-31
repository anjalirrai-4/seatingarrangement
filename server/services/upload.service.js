const XLSX = require('xlsx');
const { getDb } = require('../config/db');

const processUploads = async (files) => {
  let allStudents = [];

  // Parse each file
  for (const file of files) {
    const workbook = XLSX.read(file.buffer, { type: 'buffer' });
    
    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      const data = XLSX.utils.sheet_to_json(sheet, { defval: '' });
      
      // Normalize columns (handle case variations)
      const normalizedData = data.map(row => {
        const normalizedRow = {};
        for (const key in row) {
          const lowerKey = key.toLowerCase().trim();
          if (lowerKey.includes('usn')) normalizedRow.usn = String(row[key]).trim();
          else if (lowerKey.includes('name')) normalizedRow.name = String(row[key]).trim();
          else if (lowerKey.includes('sem')) normalizedRow.semester = parseInt(row[key], 10);
          else if (lowerKey.includes('branch')) normalizedRow.branch = String(row[key]).trim();
          else if (lowerKey.includes('sec')) normalizedRow.section = String(row[key]).trim();
        }
        return normalizedRow;
      }).filter(row => row.usn && row.name && row.semester && row.branch && row.section);
      
      allStudents = allStudents.concat(normalizedData);
    }
  }

  // Deduplicate by USN (last occurrence wins)
  const studentMap = new Map();
  for (const student of allStudents) {
    studentMap.set(student.usn, student);
  }
  const uniqueStudents = Array.from(studentMap.values());

  if (uniqueStudents.length === 0) {
    return { insertedCount: 0, message: 'No valid student data found in files.' };
  }

  const db = await getDb();
  try {
    await db.run('BEGIN TRANSACTION');

    // SQLite upsert
    const stmt = await db.prepare(`
      INSERT INTO student (usn, name, semester, branch, section) 
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(usn) DO UPDATE SET 
        name = excluded.name,
        semester = excluded.semester,
        branch = excluded.branch,
        section = excluded.section
    `);

    for (const s of uniqueStudents) {
      await stmt.run([s.usn, s.name, s.semester, s.branch, s.section]);
    }
    
    await stmt.finalize();
    await db.run('COMMIT');
    return { insertedCount: uniqueStudents.length };
  } catch (error) {
    await db.run('ROLLBACK');
    throw error;
  }
};

module.exports = {
  processUploads
};
