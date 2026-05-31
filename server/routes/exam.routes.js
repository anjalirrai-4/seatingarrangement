const express = require('express');
const router = express.Router();
const multer = require('multer');
const XLSX = require('xlsx');
const { getDb } = require('../config/db');
const { requireAuth } = require('../middleware/auth');

const storage = multer.memoryStorage();
const upload = multer({ storage });

// Get all exams
router.get('/', requireAuth, async (req, res) => {
  try {
    const db = await getDb();
    const exams = await db.all('SELECT * FROM exam ORDER BY exam_date DESC, exam_time DESC');
    res.json(exams);
  } catch (error) {
    console.error('Error fetching exams:', error);
    res.status(500).json({ message: 'Failed to fetch exams' });
  }
});

// Create new exam manually
router.post('/', requireAuth, async (req, res) => {
  const db = await getDb();
  let transactionStarted = false;
  try {
    const { subject, semester, branch, exam_date, exam_time } = req.body;
    const teacher_id = req.session.teacherId;

    if (!subject || !semester || !branch || !exam_date || !exam_time) {
      return res.status(400).json({ message: 'All fields are required' });
    }

    await db.run('BEGIN TRANSACTION');
    transactionStarted = true;

    const result = await db.run(
      'INSERT INTO exam (subject, semester, branch, exam_date, exam_time, teacher_id) VALUES (?, ?, ?, ?, ?, ?)',
      [subject, semester, branch, exam_date, exam_time, teacher_id]
    );

    const examId = result.lastID;

    // Auto-link matching students to this exam
    await db.run(
      `INSERT OR IGNORE INTO student_exam (usn, exam_id)
       SELECT usn, ? FROM student WHERE semester = ? AND branch = ?`,
      [examId, semester, branch]
    );

    await db.run('COMMIT');
    res.status(201).json({ message: 'Exam created successfully', examId });
  } catch (error) {
    if (transactionStarted) {
      try { await db.run('ROLLBACK'); } catch(e) {}
    }
    console.error('Error creating exam:', error);
    res.status(500).json({ message: 'Failed to create exam' });
  }
});

// Upload exams via Excel
router.post('/upload', requireAuth, upload.single('file'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'No file uploaded' });
  }

  const teacher_id = req.session.teacherId;
  const db = await getDb();
  let transactionStarted = false;

  try {
    const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const data = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: '' });

    const examsToInsert = [];

    // Normalize Excel columns
    for (const row of data) {
      const exam = {};
      for (const key in row) {
        const lowerKey = key.toLowerCase().trim();
        if (lowerKey.includes('sub')) exam.subject = String(row[key]).trim();
        else if (lowerKey.includes('sem')) exam.semester = parseInt(row[key], 10);
        else if (lowerKey.includes('branch')) exam.branch = String(row[key]).trim();
        else if (lowerKey.includes('date')) exam.exam_date = row[key];
        else if (lowerKey.includes('time')) exam.exam_time = String(row[key]).trim();
      }
      
      // If time is missing, default to 09:00
      if (!exam.exam_time) exam.exam_time = '09:00';
      
      // Handle Date formats
      if (exam.exam_date) {
        if (typeof exam.exam_date === 'number') {
          try {
            const date = new Date(Math.round((exam.exam_date - 25569) * 86400 * 1000));
            if (!isNaN(date.getTime())) {
              exam.exam_date = date.toISOString().split('T')[0];
            } else {
              exam.exam_date = '';
            }
          } catch(e) {
            exam.exam_date = '';
          }
        } else {
          exam.exam_date = String(exam.exam_date).trim();
        }
      }

      if (exam.subject && exam.semester && exam.branch && exam.exam_date) {
        examsToInsert.push(exam);
      }
    }

    if (examsToInsert.length === 0) {
      return res.status(400).json({ message: 'No valid exam data found. Ensure Subject, Sem, Branch, Date columns exist.' });
    }

    await db.run('BEGIN TRANSACTION');
    transactionStarted = true;

    const stmt = await db.prepare(
      'INSERT INTO exam (subject, semester, branch, exam_date, exam_time, teacher_id) VALUES (?, ?, ?, ?, ?, ?)'
    );

    let insertedCount = 0;
    for (const ex of examsToInsert) {
      const result = await stmt.run([ex.subject, ex.semester, ex.branch, ex.exam_date, ex.exam_time, teacher_id]);
      const examId = result.lastID;
      
      // Auto-link matching students to this exam
      await db.run(
        `INSERT OR IGNORE INTO student_exam (usn, exam_id)
         SELECT usn, ? FROM student WHERE semester = ? AND branch = ?`,
        [examId, ex.semester, ex.branch]
      );
      insertedCount++;
    }
    
    await stmt.finalize();
    await db.run('COMMIT');

    res.json({ message: `Successfully uploaded ${insertedCount} exams` });
  } catch (error) {
    if (transactionStarted) {
      try { await db.run('ROLLBACK'); } catch(e) {}
    }
    console.error('Error processing exam upload:', error);
    res.status(500).json({ message: error.message || 'Failed to process exam upload' });
  }
});


// Delete ALL exams
router.delete('/all', requireAuth, async (req, res) => {
  const db = await getDb();
  let transactionStarted = false;
  try {
    await db.run('BEGIN TRANSACTION');
    transactionStarted = true;
    
    // Delete related records first
    await db.run('DELETE FROM seating_allocation');
    await db.run('DELETE FROM student_exam');
    await db.run('DELETE FROM exam');
    
    await db.run('COMMIT');
    res.json({ message: 'All exams deleted successfully' });
  } catch (error) {
    if (transactionStarted) {
      try { await db.run('ROLLBACK'); } catch(e) {}
    }
    console.error('Error deleting all exams:', error);
    res.status(500).json({ message: 'Failed to delete all exams' });
  }
});

// Delete an exam
router.delete('/:id', requireAuth, async (req, res) => {
  const db = await getDb();
  let transactionStarted = false;
  try {
    const examId = req.params.id;
    await db.run('BEGIN TRANSACTION');
    transactionStarted = true;
    
    // Delete related records first
    await db.run('DELETE FROM seating_allocation WHERE exam_id = ?', [examId]);
    await db.run('DELETE FROM student_exam WHERE exam_id = ?', [examId]);
    await db.run('DELETE FROM exam WHERE exam_id = ?', [examId]);
    
    await db.run('COMMIT');
    res.json({ message: 'Exam deleted successfully' });
  } catch (error) {
    if (transactionStarted) {
      try { await db.run('ROLLBACK'); } catch(e) {}
    }
    console.error('Error deleting exam:', error);
    res.status(500).json({ message: 'Failed to delete exam' });
  }
});

module.exports = router;
