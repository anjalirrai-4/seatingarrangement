const { getDb } = require('../config/db');

const generateSeating = async (examIds, classroomIds) => {
  const db = await getDb();
  try {
    await db.run('BEGIN TRANSACTION');

    // 1. Load classrooms in order
    const placeholders = classroomIds.map(() => '?').join(',');
    const classrooms = await db.all(
      `SELECT * FROM classroom WHERE room_id IN (${placeholders}) ORDER BY room_number ASC`,
      classroomIds
    );

    if (classrooms.length === 0) throw new Error('No classrooms found');

    const totalCapacity = classrooms.reduce(
      (sum, c) => sum + c.rows_count * c.columns_count * c.seats_per_bench, 0
    );

    // 2. Load selected exams
    const examPlaceholders = examIds.map(() => '?').join(',');
    const exams = await db.all(
      `SELECT * FROM exam WHERE exam_id IN (${examPlaceholders}) ORDER BY exam_date ASC, exam_time ASC, exam_id ASC`,
      examIds
    );

    if (exams.length === 0) throw new Error('No exams found');

    // 3. Group exams by Date and Time (a specific session)
    const sessions = {};
    for (const exam of exams) {
      const sessionKey = `${exam.exam_date}_${exam.exam_time}`;
      if (!sessions[sessionKey]) sessions[sessionKey] = [];
      sessions[sessionKey].push(exam);
    }

    const allAllocations = [];

    // Delete existing allocations for all selected exams
    await db.run(`DELETE FROM seating_allocation WHERE exam_id IN (${examPlaceholders})`, examIds);

    // 4. Process each session (Date + Time) independently
    for (const sessionKey in sessions) {
      const sessionExams = sessions[sessionKey];
      
      const queues = {};
      let totalStudentsInSession = 0;

      // Load students for each exam in this session
      for (const exam of sessionExams) {
        const students = await db.all(
          `SELECT s.usn, s.name, s.branch, s.section, ? as exam_id
           FROM student s
           WHERE s.semester = ? AND LOWER(TRIM(s.branch)) = LOWER(TRIM(?))
           ORDER BY s.usn ASC`,
          [exam.exam_id, exam.semester, exam.branch]
        );
        
        if (students.length > 0) {
          queues[exam.exam_id] = students;
          totalStudentsInSession += students.length;
        }
      }

      if (totalStudentsInSession === 0) continue;

      if (totalStudentsInSession > totalCapacity) {
        const sessionDate = sessionExams[0].exam_date;
        throw new Error(`Not enough capacity for exams on ${sessionDate}. Students: ${totalStudentsInSession}, Capacity: ${totalCapacity}`);
      }

      const activeExamQueueIds = Object.keys(queues).map(Number);
      const positions2 = ['LEFT', 'RIGHT'];
      const positions3 = ['LEFT', 'MIDDLE', 'RIGHT'];

      // Perform allocation for this session
      for (const room of classrooms) {
        if (totalStudentsInSession <= 0) break;

        const positions = room.seats_per_bench === 2 ? positions2 : positions3;
        
        // Build the ordered list of bench numbers for the column-first traversal
        const benchOrder = [];
        for (let col = 0; col < room.columns_count; col++) {
          for (let row = 0; row < room.rows_count; row++) {
            // Column-major numbering: Bench 1 is front-left, Bench 2 is right behind it
            const benchNumber = col * room.rows_count + row + 1;
            benchOrder.push(benchNumber);
          }
        }

        let rightHasStudent = false;

        // For each position (LEFT, RIGHT, MIDDLE), assign one exam in order
        for (let posIdx = 0; posIdx < positions.length; posIdx++) {
          if (totalStudentsInSession <= 0) break;
          const positionName = positions[posIdx];
          
          // Pick which exam fills this position (round-robin by position index)
          const examId = activeExamQueueIds.length > 0 ? activeExamQueueIds[posIdx % activeExamQueueIds.length] : null;
          if (!examId) continue;

          const queue = queues[examId];
          if (!queue || queue.length === 0) continue;

          for (const benchNumber of benchOrder) {
            if (queue.length === 0) break;
            const student = queue.shift();
            totalStudentsInSession--;
            allAllocations.push([student.usn, examId, room.room_id, benchNumber, positionName]);
            if (positionName === 'RIGHT') rightHasStudent = true;
          }
        }

        // Space optimization: If a 3-seat bench room has no students in the RIGHT column,
        // move everyone in the MIDDLE column to the RIGHT column for better spacing.
        if (room.seats_per_bench === 3 && !rightHasStudent) {
          for (let i = 0; i < allAllocations.length; i++) {
            if (allAllocations[i][2] === room.room_id && allAllocations[i][4] === 'MIDDLE') {
              allAllocations[i][4] = 'RIGHT';
            }
          }
        }
      }
    }

    // Insert all allocations
    if (allAllocations.length > 0) {
      const stmt = await db.prepare(
        'INSERT INTO seating_allocation (usn, exam_id, room_id, bench_number, seat_position) VALUES (?, ?, ?, ?, ?)'
      );
      for (const a of allAllocations) {
        await stmt.run(a);
      }
      await stmt.finalize();
    }

    await db.run('COMMIT');
  } catch (error) {
    try { await db.run('ROLLBACK'); } catch (e) {}
    throw error;
  }
};

module.exports = { generateSeating };
