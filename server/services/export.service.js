const XLSX = require('xlsx');
const { getDb } = require('../config/db');

const exportSeating = async (date, time) => {
  const db = await getDb();
  
  const query = `
    SELECT 
      c.room_number, c.seats_per_bench,
      sa.bench_number,
      sa.seat_position,
      s.usn
    FROM seating_allocation sa
    JOIN student s ON sa.usn = s.usn
    JOIN classroom c ON sa.room_id = c.room_id
    JOIN exam e ON sa.exam_id = e.exam_id
    WHERE e.exam_date = ? AND e.exam_time = ?
    ORDER BY c.room_number ASC, sa.bench_number ASC
  `;

  const allocations = await db.all(query, [date, time]);

  if (allocations.length === 0) {
    throw new Error('No seating allocation found for this session');
  }

  // Group by room to create sheets
  const roomGroups = {};
  const roomSeatsInfo = {};
  for (const row of allocations) {
    if (!roomGroups[row.room_number]) {
      roomGroups[row.room_number] = {};
      roomSeatsInfo[row.room_number] = row.seats_per_bench;
    }
    if (!roomGroups[row.room_number][row.bench_number]) {
      roomGroups[row.room_number][row.bench_number] = {};
    }
    roomGroups[row.room_number][row.bench_number][row.seat_position] = row.usn;
  }

  const workbook = XLSX.utils.book_new();
  
  // Create a sheet for each room
  for (const [room, benches] of Object.entries(roomGroups)) {
    const seatsPerBench = roomSeatsInfo[room];
    const data = [];
    
    // Sort bench numbers numerically
    const sortedBenches = Object.keys(benches).map(Number).sort((a,b)=>a-b);
    for (const b of sortedBenches) {
       const row = { Bench: b, Left: benches[b]['LEFT'] || '-' };
       if (seatsPerBench === 3) {
         row.Center = benches[b]['MIDDLE'] || '-';
       }
       row.Right = benches[b]['RIGHT'] || '-';
       data.push(row);
    }
    
    const sheet = XLSX.utils.json_to_sheet(data);
    XLSX.utils.book_append_sheet(workbook, sheet, `Room ${room}`);
  }

  const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  return buffer;
};

module.exports = {
  exportSeating
};
