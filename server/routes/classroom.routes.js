const express = require('express');
const router = express.Router();
const { getDb } = require('../config/db');
const { requireAuth } = require('../middleware/auth');

// Get all classrooms
router.get('/', requireAuth, async (req, res) => {
  try {
    const db = await getDb();
    const classrooms = await db.all('SELECT * FROM classroom ORDER BY room_number ASC');
    res.json(classrooms);
  } catch (error) {
    console.error('Error fetching classrooms:', error);
    res.status(500).json({ message: 'Failed to fetch classrooms' });
  }
});

// Create classroom
router.post('/', requireAuth, async (req, res) => {
  try {
    const db = await getDb();
    const { room_number, rows_count, columns_count, seats_per_bench } = req.body;

    if (!room_number || !rows_count || !columns_count || !seats_per_bench) {
      return res.status(400).json({ message: 'All fields are required' });
    }
    
    if (seats_per_bench !== 2 && seats_per_bench !== 3) {
      return res.status(400).json({ message: 'Seats per bench must be 2 or 3' });
    }

    const result = await db.run(
      'INSERT INTO classroom (room_number, rows_count, columns_count, seats_per_bench) VALUES (?, ?, ?, ?)',
      [room_number, rows_count, columns_count, seats_per_bench]
    );

    res.status(201).json({ message: 'Classroom added successfully', roomId: result.lastID });
  } catch (error) {
    console.error('Error creating classroom:', error);
    res.status(500).json({ message: 'Failed to create classroom' });
  }
});

// Delete classroom
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const db = await getDb();
    const roomId = req.params.id;
    await db.run('BEGIN TRANSACTION');
    
    await db.run('DELETE FROM seating_allocation WHERE room_id = ?', [roomId]);
    await db.run('DELETE FROM classroom WHERE room_id = ?', [roomId]);
    
    await db.run('COMMIT');
    res.json({ message: 'Classroom deleted successfully' });
  } catch (error) {
    const db = await getDb();
    await db.run('ROLLBACK');
    console.error('Error deleting classroom:', error);
    res.status(500).json({ message: 'Failed to delete classroom' });
  }
});

module.exports = router;
