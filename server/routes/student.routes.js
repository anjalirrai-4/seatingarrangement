const express = require('express');
const router = express.Router();
const { getDb } = require('../config/db');

// Search student seating by USN
router.get('/search', async (req, res) => {
  try {
    const db = await getDb();
    const { usn } = req.query;
    
    if (!usn) {
      return res.status(400).json({ message: 'USN is required' });
    }

    const query = `
      SELECT 
        s.usn, s.name, s.semester, s.branch, s.section,
        e.subject, e.exam_date, e.exam_time,
        c.room_number,
        sa.bench_number, sa.seat_position
      FROM student s
      LEFT JOIN seating_allocation sa ON s.usn = sa.usn
      LEFT JOIN exam e ON sa.exam_id = e.exam_id
      LEFT JOIN classroom c ON sa.room_id = c.room_id
      WHERE s.usn = ?
    `;

    const rows = await db.all(query, [usn]);

    if (rows.length === 0) {
      return res.status(404).json({ message: 'Student not found' });
    }

    res.json({ data: rows });
  } catch (error) {
    console.error('Error searching student:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

module.exports = router;
