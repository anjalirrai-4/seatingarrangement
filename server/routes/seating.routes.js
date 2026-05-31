const express = require('express');
const router = express.Router();
const { getDb } = require('../config/db');
const { generateSeating } = require('../services/seating.service');
const { exportSeating } = require('../services/export.service');
const { requireAuth } = require('../middleware/auth');

// Generate seating allocation
router.post('/generate', requireAuth, async (req, res) => {
  try {
    const { examIds, classroomIds } = req.body;

    if (!examIds || !examIds.length || !classroomIds || !classroomIds.length) {
      return res.status(400).json({ message: 'Select at least one exam and one classroom' });
    }

    await generateSeating(examIds, classroomIds);
    res.json({ message: 'Seating generated successfully' });
  } catch (error) {
    console.error('Seating generation error:', error);
    res.status(500).json({ message: error.message || 'Failed to generate seating' });
  }
});

// Get all distinct sessions (date + time) that have seating allocations
router.get('/sessions', requireAuth, async (req, res) => {
  try {
    const db = await getDb();
    const sessions = await db.all(`
      SELECT DISTINCT e.exam_date, e.exam_time 
      FROM seating_allocation sa
      JOIN exam e ON sa.exam_id = e.exam_id
      ORDER BY e.exam_date ASC, e.exam_time ASC
    `);
    res.json(sessions);
  } catch (err) {
    console.error('Failed to fetch sessions:', err);
    res.status(500).json({ message: 'Failed to fetch sessions' });
  }
});

// Get seating layout for a specific session (date + time)
router.get('/session/:date/:time', requireAuth, async (req, res) => {
  try {
    const db = await getDb();
    const { date, time } = req.params;

    // Get ALL allocations for exams in this session
    const allocations = await db.all(`
      SELECT sa.bench_number, sa.seat_position, sa.room_id, sa.exam_id,
             s.usn, s.name, s.branch, s.section, e.subject, e.semester, 
             c.room_number, c.rows_count, c.columns_count, c.seats_per_bench
      FROM seating_allocation sa
      JOIN student s ON sa.usn = s.usn
      JOIN exam e ON sa.exam_id = e.exam_id
      JOIN classroom c ON sa.room_id = c.room_id
      WHERE e.exam_date = ? AND e.exam_time = ?
      ORDER BY c.room_number ASC, sa.bench_number ASC
    `, [date, time]);

    if (allocations.length === 0) {
      return res.json([]);
    }

    // Group by classroom
    const roomMap = {};
    for (const a of allocations) {
      if (!roomMap[a.room_id]) {
        roomMap[a.room_id] = {
          room_id: a.room_id,
          room_number: a.room_number,
          rows_count: a.rows_count,
          columns_count: a.columns_count,
          seats_per_bench: a.seats_per_bench,
          total_benches: a.rows_count * a.columns_count,
          benches: {}
        };
      }
      if (!roomMap[a.room_id].benches[a.bench_number]) {
        roomMap[a.room_id].benches[a.bench_number] = {};
      }
      roomMap[a.room_id].benches[a.bench_number][a.seat_position] = a;
    }

    res.json(Object.values(roomMap));
  } catch (error) {
    console.error('Error fetching seating:', error);
    res.status(500).json({ message: 'Failed to fetch seating data' });
  }
});

// Export seating to Excel for a specific session
router.get('/export/:date/:time', async (req, res) => {
  try {
    const { date, time } = req.params;
    const buffer = await exportSeating(date, time);

    const safeTime = time.replace(/:/g, '');
    const fileName = `Seating_${date}_${safeTime}.xlsx`;

    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buffer);
  } catch (error) {
    console.error('Export error:', error);
    res.status(500).json({ message: error.message || 'Failed to export' });
  }
});

module.exports = router;
