import 'dotenv/config';
import express from "express";
import { createServer as createViteServer } from "vite";
import { DatabaseSync } from "node:sqlite";
import cors from "cors";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import path from "path";
import fs from "fs";
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const JWT_SECRET = process.env.JWT_SECRET || "kidosport-super-secret-key-2026";

// Global error handlers to prevent automatic shutdowns in Baota/PM2
process.on('uncaughtException', (err) => {
  console.error('CRITICAL: Uncaught Exception:', err);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('CRITICAL: Unhandled Rejection at:', promise, 'reason:', reason);
});

async function startServer() {
  const app = express();
  // Support dynamic port from PM2/Baota, default to 3000
  const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;

  app.use(cors());
  app.use(express.json());

  // Initialize SQLite Database using built-in node:sqlite with auto-recovery
  let db: DatabaseSync;
  try {
    db = new DatabaseSync("database.sqlite");
    db.exec('PRAGMA journal_mode = WAL;');
    // A simple query to test if the database is readable and not malformed
    db.exec('PRAGMA user_version;');
  } catch (err: any) {
    if (err && err.message && err.message.includes('malformed')) {
      console.warn("WARNING: SQLite database is malformed. Attempting automatic recovery by renaming and creating a fresh DB...");
      try {
        fs.renameSync("database.sqlite", `database_corrupted_${Date.now()}.sqlite`);
        db = new DatabaseSync("database.sqlite");
        db.exec('PRAGMA journal_mode = WAL;');
      } catch (recoveryErr) {
        console.error("CRITICAL: Failed to recover from malformed database.", recoveryErr);
        throw recoveryErr;
      }
    } else {
      throw err;
    }
  }

  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, username TEXT, email TEXT UNIQUE, password TEXT, role TEXT, assignedClass TEXT, assignedStudentIds TEXT);
      CREATE TABLE IF NOT EXISTS classes (id TEXT PRIMARY KEY, name TEXT, grade TEXT);
      CREATE TABLE IF NOT EXISTS students (id TEXT PRIMARY KEY, name TEXT, gender TEXT, avatar TEXT, dateOfBirth TEXT, birthDate TEXT, className TEXT, grade TEXT, age REAL, height REAL, weight REAL);
      CREATE TABLE IF NOT EXISTS records (id TEXT PRIMARY KEY, studentId TEXT, standardId TEXT, level TEXT, date TEXT, evaluatorId TEXT, notes TEXT, evidenceUrls TEXT, metrics TEXT);
      CREATE TABLE IF NOT EXISTS fitness_records (
        id TEXT PRIMARY KEY, 
        studentId TEXT, 
        date TEXT, 
        evaluatorId TEXT,
        balanceBeam REAL,
        sandbagThrow REAL,
        climbingFrame REAL,
        shuttleRun REAL,
        obstacleJump REAL,
        standingLongJump REAL,
        hangingTime REAL,
        plankTime REAL,
        gripStrength REAL,
        dataAnalysis TEXT,
        teacherEvaluation TEXT,
        childSelfEval TEXT,
        parentFeedback TEXT
      );
      CREATE TABLE IF NOT EXISTS home_exercise_logs (
        id TEXT PRIMARY KEY,
        studentId TEXT,
        date TEXT,
        activityName TEXT,
        duration INTEGER,
        notes TEXT,
        mediaUrl TEXT
      );
      CREATE TABLE IF NOT EXISTS config (id TEXT PRIMARY KEY, activeStandard TEXT);
    `);
  } catch (schemaErr: any) {
     if (schemaErr && schemaErr.message && schemaErr.message.includes('malformed')) {
        console.error("CRITICAL: Database still malformed during schema creation! Backing up and overriding...");
        fs.renameSync("database.sqlite", `database_corrupted_schema_${Date.now()}.sqlite`);
        db = new DatabaseSync("database.sqlite");
        db.exec('PRAGMA journal_mode = WAL;');
        // Retry schema
        db.exec(`
          CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, username TEXT, email TEXT UNIQUE, password TEXT, role TEXT, assignedClass TEXT, assignedStudentIds TEXT);
          CREATE TABLE IF NOT EXISTS classes (id TEXT PRIMARY KEY, name TEXT, grade TEXT);
          CREATE TABLE IF NOT EXISTS students (id TEXT PRIMARY KEY, name TEXT, gender TEXT, avatar TEXT, dateOfBirth TEXT, birthDate TEXT, className TEXT, grade TEXT, age REAL, height REAL, weight REAL);
          CREATE TABLE IF NOT EXISTS records (id TEXT PRIMARY KEY, studentId TEXT, standardId TEXT, level TEXT, date TEXT, evaluatorId TEXT, notes TEXT, evidenceUrls TEXT, metrics TEXT);
          CREATE TABLE IF NOT EXISTS fitness_records (
            id TEXT PRIMARY KEY, studentId TEXT, date TEXT, evaluatorId TEXT,
            balanceBeam REAL, sandbagThrow REAL, climbingFrame REAL, shuttleRun REAL, obstacleJump REAL, standingLongJump REAL,
            hangingTime REAL, plankTime REAL, gripStrength REAL,
            dataAnalysis TEXT, teacherEvaluation TEXT, childSelfEval TEXT, parentFeedback TEXT
          );
          CREATE TABLE IF NOT EXISTS home_exercise_logs (id TEXT PRIMARY KEY, studentId TEXT, date TEXT, activityName TEXT, duration INTEGER, notes TEXT, mediaUrl TEXT);
          CREATE TABLE IF NOT EXISTS config (id TEXT PRIMARY KEY, activeStandard TEXT);
        `);
     } else {
        throw schemaErr;
     }
  }

  // Ensure columns exist to handle sqlite schema upgrades if they exist already
  const addColumn = (table: string, column: string, type: string) => {
    try {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type};`);
    } catch (e) {
      // Columns may already exist, ignore errors safely
    }
  };

  addColumn('students', 'birthDate', 'TEXT');
  addColumn('students', 'grade', 'TEXT');
  addColumn('students', 'age', 'REAL');
  addColumn('students', 'height', 'REAL');
  addColumn('students', 'weight', 'REAL');
  addColumn('records', 'metrics', 'TEXT');
  
  // Default admin
  const checkAdminStmt = db.prepare(`SELECT * FROM users WHERE email = ?`);
  const adminRow = checkAdminStmt.get('981780328@qq.com');
  if (!adminRow) {
    const hash = bcrypt.hashSync('123456', 8);
    const insertAdminStmt = db.prepare(`INSERT INTO users (id, username, email, password, role, assignedStudentIds) VALUES (?, ?, ?, ?, ?, ?)`);
    insertAdminStmt.run('admin-1', '管理员', '981780328@qq.com', hash, 'MANAGER', '[]');
  }

  const get = async (sql: string, params: any[] = []): Promise<any> => {
    return db.prepare(sql).get(...params);
  };
  const all = async (sql: string, params: any[] = []): Promise<any[]> => {
    return db.prepare(sql).all(...params);
  };
  const run = async (sql: string, params: any[] = []): Promise<void> => {
    db.prepare(sql).run(...params);
  };

  // Middleware to verify JWT
  const authenticate = (req: any, res: any, next: any) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ error: '未授权' });
    const token = authHeader.split(' ')[1];
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      req.user = decoded;
      next();
    } catch (e) {
      res.status(401).json({ error: 'Token 无效' });
    }
  };

  // --- API Routes ---

  app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body;
    try {
      // Support login with either email or username
      const user = await get(`SELECT * FROM users WHERE email = ? OR username = ?`, [email, email]);
      if (!user || !bcrypt.compareSync(password, user.password)) {
        return res.status(401).json({ error: '账号或密码错误' });
      }
      const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
      const userData = { ...user, assignedStudentIds: JSON.parse(user.assignedStudentIds || '[]') };
      delete userData.password;
      res.json({ token, user: userData });
    } catch (e) {
      res.status(500).json({ error: 'Server error' });
    }
  });

  app.post('/api/auth/register', async (req, res) => {
    const { email, password, username } = req.body;
    try {
      const existing = await get(`SELECT * FROM users WHERE email = ?`, [email]);
      if (existing) return res.status(400).json({ error: '邮箱已被注册' });
      const hash = bcrypt.hashSync(password, 8);
      const id = 'u-' + Date.now();
      await run(`INSERT INTO users (id, username, email, password, role, assignedStudentIds) VALUES (?, ?, ?, ?, ?, ?)`, 
        [id, username || email.split('@')[0], email, hash, 'PARENT', '[]']);
      
      const user = await get(`SELECT * FROM users WHERE id = ?`, [id]);
      const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
      const userData = { ...user, assignedStudentIds: JSON.parse(user.assignedStudentIds || '[]') };
      delete userData.password;
      res.json({ token, user: userData });
    } catch (e) {
      res.status(500).json({ error: 'Server error' });
    }
  });

  app.get('/api/auth/me', authenticate, async (req: any, res) => {
    try {
      const user = await get(`SELECT * FROM users WHERE id = ?`, [req.user.id]);
      if (!user) return res.status(404).json({ error: '用户不存在' });
      const userData = { ...user, assignedStudentIds: JSON.parse(user.assignedStudentIds || '[]') };
      delete userData.password;
      res.json({ user: userData });
    } catch (e) {
      res.status(500).json({ error: 'Server error' });
    }
  });

  // Users
  app.get('/api/users', authenticate, async (req: any, res) => {
    try {
      const user = await get(`SELECT * FROM users WHERE id = ?`, [req.user.id]);
      if (user.role !== 'MANAGER') return res.status(403).json({ error: 'Forbidden' });
      const users = await all(`SELECT id, username, email, role, assignedClass, assignedStudentIds FROM users`);
      res.json(users.map(u => ({ ...u, assignedStudentIds: JSON.parse(u.assignedStudentIds || '[]') })));
    } catch (e) { res.status(500).json({ error: 'Server error' }); }
  });

  app.delete('/api/users/:id', authenticate, async (req: any, res) => {
    try {
      const user = await get(`SELECT * FROM users WHERE id = ?`, [req.user.id]);
      if (user.role !== 'MANAGER') return res.status(403).json({ error: 'Forbidden' });
      if (req.params.id === req.user.id) return res.status(400).json({ error: 'Cannot delete yourself' });
      await run(`DELETE FROM users WHERE id = ?`, [req.params.id]);
      res.json({ success: true });
    } catch (e) { res.status(500).json({ error: 'Server error' }); }
  });

  app.post('/api/users', authenticate, async (req, res) => {
    const { id, username, email, password, role, assignedClass, assignedStudentIds } = req.body;
    try {
      const existing = await get(`SELECT * FROM users WHERE id = ?`, [id]);
      if (existing) {
        // Update
        await run(`UPDATE users SET username=?, role=?, assignedClass=?, assignedStudentIds=? WHERE id=?`, 
          [username, role, assignedClass, JSON.stringify(assignedStudentIds || []), id]);
      } else {
        // Create
        const hash = bcrypt.hashSync(password || '123456', 8);
        await run(`INSERT INTO users (id, username, email, password, role, assignedClass, assignedStudentIds) VALUES (?, ?, ?, ?, ?, ?, ?)`, 
          [id, username, email, hash, role, assignedClass, JSON.stringify(assignedStudentIds || [])]);
      }
      res.json({ success: true });
    } catch (e) { res.status(500).json({ error: 'Server error' }); }
  });

  app.post('/api/users/batch', authenticate, async (req, res) => {
    const users = req.body;
    try {
      db.exec('BEGIN');
      try {
        const stmt = db.prepare(`INSERT OR REPLACE INTO users (id, username, email, password, role, assignedClass, assignedStudentIds) VALUES (?, ?, ?, ?, ?, ?, ?)`);
        for (const u of users) {
          const passwordToHash = u.password || '123456';
          const hash = bcrypt.hashSync(passwordToHash, 8);
          stmt.run(u.id, u.username, u.email, hash, u.role, u.assignedClass, JSON.stringify(u.assignedStudentIds || []));
        }
        db.exec('COMMIT');
        res.json({ success: true });
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    } catch (e) { 
      console.error('Batch Users Error:', e);
      res.status(500).json({ error: 'Server error' }); 
    }
  });

  // Classes
  app.get('/api/classes', authenticate, async (req, res) => {
    try {
      const classes = await all(`SELECT * FROM classes`);
      res.json(classes);
    } catch (e) { res.status(500).json({ error: 'Server error' }); }
  });

  app.post('/api/classes', authenticate, async (req, res) => {
    const { id, name, grade } = req.body;
    try {
      await run(`INSERT OR REPLACE INTO classes (id, name, grade) VALUES (?, ?, ?)`, [id, name, grade]);
      res.json({ success: true });
    } catch (e) { res.status(500).json({ error: 'Server error' }); }
  });

  app.post('/api/classes/batch', authenticate, async (req, res) => {
    const classes = req.body;
    try {
      for (const c of classes) {
        await run(`INSERT OR REPLACE INTO classes (id, name, grade) VALUES (?, ?, ?)`, [c.id, c.name, c.grade]);
      }
      res.json({ success: true });
    } catch (e) { res.status(500).json({ error: 'Server error' }); }
  });

  app.delete('/api/classes/:id', authenticate, async (req, res) => {
    try {
      await run(`DELETE FROM classes WHERE id = ?`, [req.params.id]);
      res.json({ success: true });
    } catch (e) { res.status(500).json({ error: 'Server error' }); }
  });

  // Students
  app.get('/api/students', authenticate, async (req: any, res) => {
    try {
      const user = await get(`SELECT * FROM users WHERE id = ?`, [req.user.id]);
      let students = [];
      if (user.role === 'MANAGER') {
        students = await all(`SELECT * FROM students`);
      } else if (user.role === 'TEACHER' && user.assignedClass) {
        students = await all(`SELECT * FROM students WHERE className = ?`, [user.assignedClass]);
      } else if (user.role === 'PARENT') {
        const ids = JSON.parse(user.assignedStudentIds || '[]');
        if (ids.length > 0) {
          const placeholders = ids.map(() => '?').join(',');
          students = await all(`SELECT * FROM students WHERE id IN (${placeholders})`, ids);
        }
      }
      res.json(students);
    } catch (e) { res.status(500).json({ error: 'Server error' }); }
  });

  app.post('/api/students', authenticate, async (req: any, res) => {
    try {
      const user = await get(`SELECT * FROM users WHERE id = ?`, [req.user.id]);
      if (user.role !== 'MANAGER' && user.role !== 'TEACHER') return res.status(403).json({ error: 'Forbidden' });
      const s = req.body;
      await run(`
        INSERT OR REPLACE INTO students (id, name, gender, birthDate, className, grade, age, height, weight)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [s.id, s.name, s.gender, s.birthDate, s.className, s.grade, s.age ?? null, s.height ?? null, s.weight ?? null]);
      res.json({ success: true });
    } catch (e) { res.status(500).json({ error: 'Server error' }); }
  });

  app.delete('/api/students/:id', authenticate, async (req: any, res) => {
    try {
      const user = await get(`SELECT * FROM users WHERE id = ?`, [req.user.id]);
      if (user.role !== 'MANAGER') return res.status(403).json({ error: 'Forbidden' });
      await run(`DELETE FROM students WHERE id = ?`, [req.params.id]);
      // Also delete related records
      await run(`DELETE FROM records WHERE studentId = ?`, [req.params.id]);
      await run(`DELETE FROM fitness_records WHERE studentId = ?`, [req.params.id]);
      await run(`DELETE FROM home_exercise_logs WHERE studentId = ?`, [req.params.id]);
      res.json({ success: true });
    } catch (e) { res.status(500).json({ error: 'Server error' }); }
  });

  app.post('/api/students/batch', authenticate, async (req, res) => {
    const students = req.body;
    try {
      db.exec('BEGIN');
      try {
        const stmt = db.prepare(`INSERT OR REPLACE INTO students (id, name, gender, birthDate, className, grade, age, height, weight) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
        for (const s of students) {
          stmt.run(s.id, s.name, s.gender, s.birthDate, s.className, s.grade, s.age ?? null, s.height ?? null, s.weight ?? null);
        }
        db.exec('COMMIT');
        res.json({ success: true });
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    } catch (e: any) { 
      console.error("Batch Create Students Error", e);
      res.status(500).json({ error: e.message || 'Server error' }); 
    }
  });

  // Records
  app.get('/api/records', authenticate, async (req: any, res) => {
    try {
      const user = await get(`SELECT * FROM users WHERE id = ?`, [req.user.id]);
      let records = [];
      if (user.role === 'MANAGER') {
        records = await all(`SELECT * FROM records`);
      } else if (user.role === 'TEACHER' && user.assignedClass) {
        // Only return records for students in the teacher's class
        records = await all(`
          SELECT r.* FROM records r
          JOIN students s ON r.studentId = s.id
          WHERE s.className = ?
        `, [user.assignedClass]);
      } else if (user.role === 'PARENT') {
        const ids = JSON.parse(user.assignedStudentIds || '[]');
        if (ids.length > 0) {
          const placeholders = ids.map(() => '?').join(',');
          records = await all(`SELECT * FROM records WHERE studentId IN (${placeholders})`, ids);
        }
      }
      res.json(records.map(r => ({ ...r, evidenceUrls: JSON.parse(r.evidenceUrls || '[]'), metrics: JSON.parse(r.metrics || '{}') })));
    } catch (e) { res.status(500).json({ error: 'Server error' }); }
  });

  app.post('/api/records/batch', authenticate, async (req, res) => {
    const records = req.body;
    try {
      db.exec('BEGIN');
      try {
        const stmt = db.prepare(`INSERT OR REPLACE INTO records (id, studentId, standardId, level, date, evaluatorId, notes, evidenceUrls, metrics) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
        for (const r of records) {
          stmt.run(r.id, r.studentId, r.standardId, r.level || '', r.date, r.evaluatorId || '', r.notes || '', JSON.stringify(r.evidenceUrls || []), JSON.stringify(r.metrics || {}));
        }
        db.exec('COMMIT');
        res.json({ success: true });
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    } catch (e: any) { 
      console.error("Batch Create Records Error", e);
      res.status(500).json({ error: e.message || 'Server error' }); 
    }
  });

  // Fitness Records
  app.get('/api/fitness-records', authenticate, async (req: any, res) => {
    try {
      const user = await get(`SELECT * FROM users WHERE id = ?`, [req.user.id]);
      let records = [];
      if (user.role === 'MANAGER') {
        records = await all(`
          SELECT f.*, s.name as studentName, s.className 
          FROM fitness_records f
          JOIN students s ON f.studentId = s.id
          ORDER BY f.date DESC
        `);
      } else if (user.role === 'TEACHER' && user.assignedClass) {
        records = await all(`
          SELECT f.*, s.name as studentName, s.className 
          FROM fitness_records f
          JOIN students s ON f.studentId = s.id
          WHERE s.className = ?
          ORDER BY f.date DESC
        `, [user.assignedClass]);
      } else if (user.role === 'PARENT') {
        const ids = JSON.parse(user.assignedStudentIds || '[]');
        if (ids.length > 0) {
          const placeholders = ids.map(() => '?').join(',');
          records = await all(`
            SELECT f.*, s.name as studentName, s.className 
            FROM fitness_records f
            JOIN students s ON f.studentId = s.id
            WHERE f.studentId IN (${placeholders}) 
            ORDER BY f.date DESC
          `, ids);
        }
      }
      res.json(records);
    } catch (e) { res.status(500).json({ error: 'Server error' }); }
  });

  app.post('/api/fitness-records', authenticate, async (req, res) => {
    const r = req.body;
    try {
      await run(`INSERT OR REPLACE INTO fitness_records (
        id, studentId, date, evaluatorId, 
        balanceBeam, sandbagThrow, climbingFrame, shuttleRun, obstacleJump, 
        standingLongJump, hangingTime, plankTime, gripStrength, 
        dataAnalysis, teacherEvaluation, childSelfEval, parentFeedback
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, 
      [
        r.id ?? null, r.studentId ?? null, r.date ?? null, r.evaluatorId ?? null, 
        r.balanceBeam ?? null, r.sandbagThrow ?? null, r.climbingFrame ?? null, r.shuttleRun ?? null, r.obstacleJump ?? null, 
        r.standingLongJump ?? null, r.hangingTime ?? null, r.plankTime ?? null, r.gripStrength ?? null, 
        r.dataAnalysis ?? null, r.teacherEvaluation ?? null, r.childSelfEval ?? null, r.parentFeedback ?? null
      ]);
      res.json({ success: true });
    } catch (e) { res.status(500).json({ error: 'Server error' }); }
  });

  // Home Exercise Logs
  app.get('/api/home-exercise-logs', authenticate, async (req, res) => {
    try {
      const logs = await all(`SELECT * FROM home_exercise_logs ORDER BY date DESC`);
      res.json(logs);
    } catch (e) { res.status(500).json({ error: 'Server error' }); }
  });

  app.post('/api/home-exercise-logs', authenticate, async (req, res) => {
    const l = req.body;
    try {
      await run(`INSERT OR REPLACE INTO home_exercise_logs (
        id, studentId, date, activityName, duration, notes, mediaUrl
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`, 
      [l.id ?? null, l.studentId ?? null, l.date ?? null, l.activityName ?? null, l.duration ?? null, l.notes ?? null, l.mediaUrl ?? null]);
      res.json({ success: true });
    } catch (e) { res.status(500).json({ error: 'Server error' }); }
  });

  // Config
  app.get('/api/config', authenticate, async (req, res) => {
    try {
      const config = await get(`SELECT * FROM config WHERE id = 'main'`);
      if (config) {
        res.json({ activeStandard: JSON.parse(config.activeStandard) });
      } else {
        res.json({});
      }
    } catch (e) { res.status(500).json({ error: 'Server error' }); }
  });

  app.post('/api/config', authenticate, async (req, res) => {
    try {
      await run(`INSERT OR REPLACE INTO config (id, activeStandard) VALUES ('main', ?)`, [JSON.stringify(req.body.activeStandard)]);
      res.json({ success: true });
    } catch (e) { res.status(500).json({ error: 'Server error' }); }
  });

  // AI Proxy Endpoint
  app.post('/api/ai/generate', authenticate, async (req, res) => {
    const { prompt, responseFormat, isVideo } = req.body;
    try {
      // 支持通过环境变量灵活配置任意兼容 OpenAI 格式的国内大模型
      let apiKey = process.env.AI_API_KEY || process.env.DEEPSEEK_API_KEY;
      const baseUrl = process.env.AI_BASE_URL || 'https://api.deepseek.com/v1/chat/completions';
      const model = process.env.AI_MODEL || 'deepseek-chat';
      const { prompt, responseFormat, mediaData, mimeType } = req.body;

      if (!apiKey) {
        console.error("API KEY IS MISSING IN ENV");
        return res.status(500).json({ error: '未配置 AI API Key，请在环境变量中设置 AI_API_KEY 或 DEEPSEEK_API_KEY' });
      }

      // Auto-sanitize if the user accidentally pasted things like "Api:sk-..." or "sk- ... "
      apiKey = apiKey.trim().replace(/^.*?(sk-[a-zA-Z0-9]+)$/, '$1');

      let userContent: any = prompt;
      if (mediaData && mimeType) {
        userContent = [
          { type: 'text', text: prompt },
          { type: 'image_url', image_url: { url: `data:${mimeType};base64,${mediaData}` } }
        ];
      }

      const response = await fetch(baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: model,
          messages: [
            { role: 'system', content: `你是一个专业的幼儿教育和运动评估专家。${responseFormat === 'json' ? '请务必只输出合法的 JSON 格式内容，不要包含任何 Markdown 代码块标签或其他解释性文字。' : ''}` },
            { role: 'user', content: userContent }
          ],
          response_format: responseFormat === 'json' ? { type: 'json_object' } : undefined
        })
      });

      if (!response.ok) {
        const errorData = await response.text();
        console.error('AI API Error Details:', errorData, 'Status:', response.status, 'Key prefix:', apiKey.substring(0, 5));
        return res.status(500).json({ error: 'AI 服务调用失败，请检查 API Key 或余额', details: errorData });
      }

      const data = await response.json();
      res.json({ text: data.choices[0].message.content });
    } catch (e) {
      console.error('AI Proxy Error:', e);
      res.status(500).json({ error: 'Server error' });
    }
  });

  // Data Backup
  app.get('/api/backup', authenticate, async (req, res) => {
    try {
      const users = await all(`SELECT id, username, email, role, assignedClass, assignedStudentIds FROM users`);
      const classes = await all(`SELECT * FROM classes`);
      const students = await all(`SELECT * FROM students`);
      const records = await all(`SELECT * FROM records`);
      const fitnessRecords = await all(`SELECT * FROM fitness_records`);
      const homeExerciseLogs = await all(`SELECT * FROM home_exercise_logs`);
      const config = await get(`SELECT * FROM config WHERE id = 'main'`);
      
      res.json({
        users,
        classes,
        students,
        records: records.map(r => ({ ...r, metrics: JSON.parse(r.metrics) })),
        fitnessRecords,
        homeExerciseLogs,
        config: config ? { activeStandard: JSON.parse(config.activeStandard) } : null,
        exportDate: new Date().toISOString()
      });
    } catch (e) { res.status(500).json({ error: 'Server error' }); }
  });

  app.post('/api/restore', authenticate, async (req: any, res) => {
    if (req.user.role !== 'MANAGER') return res.status(403).json({ error: 'Forbidden' });
    const data = req.body;
    try {
      db.exec('BEGIN');
      try {
        // Clear existing data (except the current manager to avoid lockout)
        db.prepare(`DELETE FROM users WHERE id != ?`).run(req.user.id);
        db.prepare(`DELETE FROM classes`).run();
        db.prepare(`DELETE FROM students`).run();
        db.prepare(`DELETE FROM records`).run();
        db.prepare(`DELETE FROM fitness_records`).run();
        db.prepare(`DELETE FROM home_exercise_logs`).run();

        // Restore Users (excluding the manager who might already exist)
        if (data.users) {
          const insertUser = db.prepare(`INSERT OR IGNORE INTO users (id, username, email, role, assignedClass, assignedStudentIds, password) VALUES (?, ?, ?, ?, ?, ?, ?)`);
          data.users.forEach((u: any) => {
            insertUser.run(u.id, u.username, u.email, u.role, u.assignedClass, u.assignedStudentIds || '[]', bcrypt.hashSync('123456', 8));
          });
        }

        // Restore Classes
        if (data.classes) {
          const insertCls = db.prepare(`INSERT INTO classes (id, name, grade) VALUES (?, ?, ?)`);
          data.classes.forEach((c: any) => insertCls.run(c.id, c.name, c.grade));
        }

        // Restore Students
        if (data.students) {
          const insertStd = db.prepare(`INSERT INTO students (id, name, gender, avatar, dateOfBirth, className) VALUES (?, ?, ?, ?, ?, ?)`);
          data.students.forEach((s: any) => insertStd.run(s.id, s.name, s.gender, s.avatar, s.dateOfBirth, s.className));
        }

        // Restore Records
        if (data.records) {
          const insertRec = db.prepare(`INSERT INTO records (id, studentId, standardId, level, date, evaluatorId, notes, evidenceUrls, metrics) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
          data.records.forEach((r: any) => insertRec.run(r.id, r.studentId, r.standardId, r.level, r.date, r.evaluatorId, r.notes, r.evidenceUrls, JSON.stringify(r.metrics)));
        }

        // Restore Fitness Records
        if (data.fitnessRecords) {
          const insertFit = db.prepare(`INSERT INTO fitness_records (id, studentId, date, evaluatorId, balanceBeam, sandbagThrow, climbingFrame, shuttleRun, obstacleJump, standingLongJump, hangingTime, plankTime, gripStrength, dataAnalysis, teacherEvaluation, childSelfEval, parentFeedback) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
          data.fitnessRecords.forEach((f: any) => insertFit.run(f.id, f.studentId, f.date, f.evaluatorId, f.balanceBeam, f.sandbagThrow, f.climbingFrame, f.shuttleRun, f.obstacleJump, f.standingLongJump, f.hangingTime, f.plankTime, f.gripStrength, f.dataAnalysis, f.teacherEvaluation, f.childSelfEval, f.parentFeedback));
        }

        // Restore Home Exercise Logs
        if (data.homeExerciseLogs) {
          const insertHome = db.prepare(`INSERT INTO home_exercise_logs (id, studentId, date, activityName, duration, notes, mediaUrl) VALUES (?, ?, ?, ?, ?, ?, ?)`);
          data.homeExerciseLogs.forEach((h: any) => insertHome.run(h.id, h.studentId, h.date, h.activityName, h.duration, h.notes, h.mediaUrl));
        }

        // Restore Config
        if (data.config && data.config.activeStandard) {
          db.prepare(`INSERT OR REPLACE INTO config (id, activeStandard) VALUES ('main', ?)`).run(JSON.stringify(data.config.activeStandard));
        }
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
      res.json({ success: true });
    } catch (e) { 
      console.error('Restore Error:', e);
      res.status(500).json({ error: 'Restore failed' }); 
    }
  });

  // Resolve static path
  const distPath = path.resolve(__dirname, 'www');
  const indexPath = path.join(distPath, 'index.html');
  
  // In AI Studio, DISABLE_HMR is set to 'true'. This is a very reliable way to detect the AI Studio dev environment.
  // Otherwise, we rely on the standard NODE_ENV development explicitly.
  const isDevEnvironment = process.env.NODE_ENV === 'development' || process.env.DISABLE_HMR === 'true' || process.argv.includes('--dev');
  const hasBuiltWww = fs.existsSync(indexPath);
  
  // Deploy mode triggers if NOT in a dev environment OR if we strictly intended to run production. 
  // For Baota (where ENV vars might be missing), if they have built the 'www' directory and they didn't pass --dev, we serve static.
  if (!isDevEnvironment && hasBuiltWww) {
    console.log("Serving production static files from www directory.");
    app.use(express.static(distPath));
    app.use((req, res, next) => {
      // Fallback for SPA routing
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send("index.html not found. Please run npm run build.");
      }
    });
  } else {
    console.log("Serving via Vite development middleware.");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
