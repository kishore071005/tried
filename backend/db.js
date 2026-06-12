const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

// Parse .env manually to avoid extra dependencies
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  const envConfig = fs.readFileSync(envPath, 'utf8');
  envConfig.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const [key, ...values] = trimmed.split('=');
      const val = values.join('=').trim();
      process.env[key.trim()] = val;
    }
  });
}

const APPLICATIONS_FILE = path.join(__dirname, 'data', 'applications.json');
const APPLICATIONS_LARGE_FILE = path.join(__dirname, 'data', 'applications_large.json');
const STAFF_FILE = path.join(__dirname, 'data', 'mandal_staff.json');

// Default Mandal Staff Counts
const DEFAULT_STAFF = {
  'Anandapuram': 4,
  'Bheemunipatnam': 5,
  'Gajuwaka': 6,
  'Padmanabham': 3,
  'Pendurthi': 4,
  'Visakhapatnam Rural': 5,
  'Visakhapatnam Urban': 7
};

// Ensure local JSON files have initial data
function ensureLocalJSONData() {
  // If applications.json does not exist or is small, seed it with the large dataset
  if (!fs.existsSync(APPLICATIONS_FILE) || fs.statSync(APPLICATIONS_FILE).size < 20000) {
    if (fs.existsSync(APPLICATIONS_LARGE_FILE)) {
      fs.copyFileSync(APPLICATIONS_LARGE_FILE, APPLICATIONS_FILE);
      console.log('Seeded local applications.json with large historical dataset.');
    }
  }

  // Ensure mandal_staff.json exists
  if (!fs.existsSync(STAFF_FILE)) {
    fs.writeFileSync(STAFF_FILE, JSON.stringify(DEFAULT_STAFF, null, 2), 'utf8');
  }
}

ensureLocalJSONData();

const pgConfig = {
  host: process.env.PGHOST || 'localhost',
  port: parseInt(process.env.PGPORT || '5432'),
  database: process.env.PGDATABASE || 'smartcert',
  user: process.env.PGUSER || 'postgres',
  password: process.env.PGPASSWORD || 'admin',
};

const pool = new Pool(pgConfig);
let isPostgresConnected = false;

async function testConnection() {
  try {
    const client = await pool.connect();
    isPostgresConnected = true;
    console.log('PostgreSQL database connected successfully on port ' + pgConfig.port);
    client.release();
    await initializeDatabase();
  } catch (error) {
    console.warn('PostgreSQL connection failed. Falling back to local JSON file storage.', error.message);
    isPostgresConnected = false;
  }
}

// Create tables and seed data if PostgreSQL is connected
async function initializeDatabase() {
  try {
    // 1. Create applications table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS applications (
        id VARCHAR(50) PRIMARY KEY,
        citizen_name VARCHAR(255) NOT NULL,
        citizen_phone VARCHAR(20) NOT NULL,
        mandal VARCHAR(100) NOT NULL,
        village VARCHAR(100) NOT NULL,
        certificate_type VARCHAR(100) NOT NULL,
        status VARCHAR(50) NOT NULL,
        applied_date DATE NOT NULL,
        action_date DATE,
        remarks TEXT,
        attachments TEXT,
        timeline TEXT
      );
    `);

    // 2. Create mandal_staff table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS mandal_staff (
        mandal VARCHAR(100) PRIMARY KEY,
        staff_count INTEGER NOT NULL
      );
    `);

    // Check if staff count is empty, seed it
    const staffRes = await pool.query('SELECT COUNT(*) FROM mandal_staff');
    if (parseInt(staffRes.rows[0].count) === 0) {
      for (const [mandal, count] of Object.entries(DEFAULT_STAFF)) {
        await pool.query('INSERT INTO mandal_staff (mandal, staff_count) VALUES ($1, $2)', [mandal, count]);
      }
      console.log('Seeded mandal_staff table in PostgreSQL.');
    }

    // Check if applications table is empty, seed it from applications.json
    const appRes = await pool.query('SELECT COUNT(*) FROM applications');
    if (parseInt(appRes.rows[0].count) === 0) {
      const apps = JSON.parse(fs.readFileSync(APPLICATIONS_FILE, 'utf8'));
      console.log(`Seeding PostgreSQL applications table with ${apps.length} records...`);
      
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        for (const app of apps) {
          const attachmentsStr = JSON.stringify(app.attachments || []);
          const timelineStr = JSON.stringify(app.timeline || []);
          const phone = app.citizenPhone || "9876543210"; // default if missing
          
          await client.query(`
            INSERT INTO applications 
            (id, citizen_name, citizen_phone, mandal, village, certificate_type, status, applied_date, action_date, remarks, attachments, timeline) 
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
          `, [
            app.id,
            app.citizenName,
            phone,
            app.mandal,
            app.village,
            app.certificateType,
            app.status,
            app.appliedDate,
            app.actionDate,
            app.remarks,
            attachmentsStr,
            timelineStr
          ]);
        }
        await client.query('COMMIT');
        console.log('PostgreSQL applications seeding completed successfully.');
      } catch (err) {
        await client.query('ROLLBACK');
        console.error('Error seeding applications in PostgreSQL:', err);
      } finally {
        client.release();
      }
    }
  } catch (err) {
    console.error('Error initializing PostgreSQL tables:', err);
  }
}

// Run the connection test asynchronously
testConnection();

// Dynamic CRUD handlers
async function getApplications() {
  if (isPostgresConnected) {
    try {
      const res = await pool.query('SELECT * FROM applications');
      return res.rows.map(row => ({
        id: row.id,
        citizenName: row.citizen_name,
        citizenPhone: row.citizen_phone,
        mandal: row.mandal,
        village: row.village,
        certificateType: row.certificate_type,
        status: row.status,
        appliedDate: row.applied_date.toISOString().split('T')[0],
        actionDate: row.action_date ? row.action_date.toISOString().split('T')[0] : null,
        remarks: row.remarks,
        attachments: JSON.parse(row.attachments || '[]'),
        timeline: JSON.parse(row.timeline || '[]')
      }));
    } catch (err) {
      console.error('PostgreSQL getApplications error, fallback to JSON:', err);
    }
  }
  // Local JSON fallback
  return JSON.parse(fs.readFileSync(APPLICATIONS_FILE, 'utf8'));
}

async function addApplication(app) {
  if (isPostgresConnected) {
    try {
      await pool.query(`
        INSERT INTO applications 
        (id, citizen_name, citizen_phone, mandal, village, certificate_type, status, applied_date, remarks, attachments, timeline)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      `, [
        app.id,
        app.citizenName,
        app.citizenPhone || "9876543210",
        app.mandal,
        app.village,
        app.certificateType,
        app.status,
        app.appliedDate,
        app.remarks,
        JSON.stringify(app.attachments || []),
        JSON.stringify(app.timeline || [])
      ]);
      return true;
    } catch (err) {
      console.error('PostgreSQL addApplication error, fallback to JSON:', err);
    }
  }
  
  // JSON Fallback
  const apps = JSON.parse(fs.readFileSync(APPLICATIONS_FILE, 'utf8'));
  apps.push(app);
  fs.writeFileSync(APPLICATIONS_FILE, JSON.stringify(apps, null, 2), 'utf8');
  return true;
}

async function updateApplicationAction(id, updateData) {
  // updateData has: status, actionDate, remarks, timeline
  if (isPostgresConnected) {
    try {
      await pool.query(`
        UPDATE applications 
        SET status = $1, action_date = $2, remarks = $3, timeline = $4
        WHERE id = $5
      `, [
        updateData.status,
        updateData.actionDate,
        updateData.remarks,
        JSON.stringify(updateData.timeline),
        id
      ]);
      return true;
    } catch (err) {
      console.error('PostgreSQL updateApplicationAction error, fallback to JSON:', err);
    }
  }

  // JSON Fallback
  const apps = JSON.parse(fs.readFileSync(APPLICATIONS_FILE, 'utf8'));
  const idx = apps.findIndex(a => a.id === id);
  if (idx !== -1) {
    apps[idx].status = updateData.status;
    apps[idx].actionDate = updateData.actionDate;
    apps[idx].remarks = updateData.remarks;
    apps[idx].timeline = updateData.timeline;
    fs.writeFileSync(APPLICATIONS_FILE, JSON.stringify(apps, null, 2), 'utf8');
  }
  return true;
}

async function getStaff() {
  if (isPostgresConnected) {
    try {
      const res = await pool.query('SELECT * FROM mandal_staff');
      const staffMap = {};
      res.rows.forEach(row => {
        staffMap[row.mandal] = row.staff_count;
      });
      return staffMap;
    } catch (err) {
      console.error('PostgreSQL getStaff error, fallback to JSON:', err);
    }
  }
  
  // JSON Fallback
  if (!fs.existsSync(STAFF_FILE)) {
    fs.writeFileSync(STAFF_FILE, JSON.stringify(DEFAULT_STAFF, null, 2), 'utf8');
  }
  return JSON.parse(fs.readFileSync(STAFF_FILE, 'utf8'));
}

async function updateStaff(mandal, count) {
  if (isPostgresConnected) {
    try {
      await pool.query(`
        INSERT INTO mandal_staff (mandal, staff_count)
        VALUES ($1, $2)
        ON CONFLICT (mandal) DO UPDATE SET staff_count = $2
      `, [mandal, count]);
      return true;
    } catch (err) {
      console.error('PostgreSQL updateStaff error, fallback to JSON:', err);
    }
  }

  // JSON Fallback
  const staff = JSON.parse(fs.readFileSync(STAFF_FILE, 'utf8'));
  staff[mandal] = count;
  fs.writeFileSync(STAFF_FILE, JSON.stringify(staff, null, 2), 'utf8');
  return true;
}

module.exports = {
  getApplications,
  addApplication,
  updateApplicationAction,
  getStaff,
  updateStaff,
  isPostgresConnected: () => isPostgresConnected
};
