const { getDb } = require('./server/config/db');
const bcrypt = require('bcryptjs');

const reset = async () => {
  const db = await getDb();
  const hash = await bcrypt.hash('admin123', 10);
  
  // Check if admin exists
  const admin = await db.get("SELECT * FROM teacher WHERE email = 'admin@college.edu'");
  
  if (admin) {
    await db.run("UPDATE teacher SET password = ? WHERE email = 'admin@college.edu'", [hash]);
    console.log('Password reset to admin123');
  } else {
    await db.run("INSERT INTO teacher (name, email, password) VALUES ('Admin', 'admin@college.edu', ?)", [hash]);
    console.log('Admin user created with password admin123');
  }
};

reset().catch(console.error);
