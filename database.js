const Database = require('better-sqlite3');
const path = require('path');

// ─────────────────────────────────────────────
//  DATABASE CONNECTION
// ─────────────────────────────────────────────
const db = new Database(path.join(__dirname, 'inamigos.db'));

// WAL mode for better read/write concurrency
db.pragma('journal_mode = WAL');
// FIX: enforce foreign key constraints
db.pragma('foreign_keys = ON');

// ─────────────────────────────────────────────
//  CREATE TABLES
// ─────────────────────────────────────────────

db.exec(`
  CREATE TABLE IF NOT EXISTS volunteer_applications (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL,
    email       TEXT NOT NULL,
    phone       TEXT NOT NULL,
    project     TEXT NOT NULL,
    involvement TEXT NOT NULL DEFAULT 'field',
    message     TEXT NOT NULL,
    status      TEXT NOT NULL DEFAULT 'pending',
    created_at  DATETIME DEFAULT (datetime('now','localtime'))
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS donation_interests (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT NOT NULL DEFAULT 'Anonymous',
    email      TEXT NOT NULL DEFAULT '',
    amount     INTEGER NOT NULL CHECK(amount > 0),
    project    TEXT NOT NULL,
    created_at DATETIME DEFAULT (datetime('now','localtime'))
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS newsletter_subscribers (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    email      TEXT NOT NULL UNIQUE,
    created_at DATETIME DEFAULT (datetime('now','localtime'))
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS project_likes (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id TEXT NOT NULL,
    item_type  TEXT NOT NULL DEFAULT 'project',
    ip_hash    TEXT NOT NULL,
    created_at DATETIME DEFAULT (datetime('now','localtime'))
  )
`);

// FIX: add index on project_likes for faster lookups
db.exec(`
  CREATE INDEX IF NOT EXISTS idx_likes_project ON project_likes(project_id);
  CREATE INDEX IF NOT EXISTS idx_likes_iphash  ON project_likes(ip_hash);
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS comments (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id  TEXT NOT NULL,
    author_name TEXT NOT NULL,
    content     TEXT NOT NULL,
    avatar_seed TEXT,
    created_at  DATETIME DEFAULT (datetime('now','localtime'))
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS contact_messages (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT NOT NULL,
    email      TEXT NOT NULL,
    subject    TEXT NOT NULL DEFAULT 'General Enquiry',
    message    TEXT NOT NULL,
    created_at DATETIME DEFAULT (datetime('now','localtime'))
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS impact_stats (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    stat_key TEXT NOT NULL UNIQUE,
    value    INTEGER NOT NULL DEFAULT 0,
    label    TEXT,
    icon     TEXT
  )
`);

// ─────────────────────────────────────────────
//  SEED DATA (only if tables are empty)
// ─────────────────────────────────────────────

const statsCount = db.prepare('SELECT COUNT(*) as c FROM impact_stats').get();
if (statsCount.c === 0) {
  const ins = db.prepare('INSERT OR IGNORE INTO impact_stats (stat_key, value, label, icon) VALUES (?, ?, ?, ?)');
  ins.run('meals_served',      15000, 'Meals Served (Project Seva)',         'fa-bowl-food');
  ins.run('children_educated',  5000, 'Children Educated (Bachpanshala)',     'fa-graduation-cap');
  ins.run('animals_helped',     1200, 'Animals Sheltered/Fed (Project Jeev)', 'fa-paw');
  ins.run('women_empowered',    2500, 'Women Empowered (Project Udaan)',      'fa-person-dress');
}

const commentsCount = db.prepare('SELECT COUNT(*) as c FROM comments').get();
if (commentsCount.c === 0) {
  const ins = db.prepare('INSERT INTO comments (project_id, author_name, content, avatar_seed) VALUES (?, ?, ?, ?)');
  ins.run('bachpanshala', 'Priya Sharma', 'Amazing work! My daughter now attends Bachpanshala every weekend. She loves the creative sessions!', 'priya');
  ins.run('seva',         'Rohit Verma',  'I volunteered for the Seva distribution last month. The smiles on faces made it all worth it.', 'rohit');
  ins.run('jeev',         'Anjali Mehta', 'Project Jeev is doing incredible work. The feeding runs happen daily — truly committed volunteers.', 'anjali');
  ins.run('udaan',        'Rekha Devi',   'I completed the tailoring course. Now I earn from home. Thank you InAmigos Udaan team!', 'rekha');
  ins.run('prakriti',     'Suresh Patel', 'We planted 100 trees in our colony last Sunday with the Prakriti team. Beautiful initiative!', 'suresh');
  ins.run('vikas',        'Neha Gupta',   'The digital internship at Vikas gave me real-world experience. Landed my first job because of it!', 'neha');
}

// ─────────────────────────────────────────────
//  PREPARED QUERIES
// ─────────────────────────────────────────────
const queries = {

  // ── Volunteer Applications ──
  insertVolunteer: db.prepare(
    'INSERT INTO volunteer_applications (name, email, phone, project, involvement, message) VALUES (?, ?, ?, ?, ?, ?)'
  ),
  getAllVolunteers: db.prepare(
    'SELECT * FROM volunteer_applications ORDER BY created_at DESC'
  ),
  countVolunteers: db.prepare(
    'SELECT COUNT(*) as total FROM volunteer_applications'
  ),

  // ── Donation Interests ──
  insertDonation: db.prepare(
    'INSERT INTO donation_interests (name, email, amount, project) VALUES (?, ?, ?, ?)'
  ),
  getAllDonations: db.prepare(
    'SELECT * FROM donation_interests ORDER BY created_at DESC'
  ),
  totalDonationInterest: db.prepare(
    'SELECT COALESCE(SUM(amount), 0) as total FROM donation_interests'
  ),

  // ── Newsletter Subscribers ──
  insertNewsletter: db.prepare(
    'INSERT OR IGNORE INTO newsletter_subscribers (email) VALUES (?)'
  ),
  countNewsletter: db.prepare(
    'SELECT COUNT(*) as total FROM newsletter_subscribers'
  ),
  getAllSubscribers: db.prepare(
    'SELECT * FROM newsletter_subscribers ORDER BY created_at DESC'
  ),

  // ── Project Likes ──
  insertLike: db.prepare(
    'INSERT INTO project_likes (project_id, item_type, ip_hash) VALUES (?, ?, ?)'
  ),
  countLikes: db.prepare(
    'SELECT project_id, COUNT(*) as count FROM project_likes GROUP BY project_id ORDER BY count DESC'
  ),
  getLikesForProject: db.prepare(
    'SELECT COUNT(*) as count FROM project_likes WHERE project_id = ?'
  ),
  checkLiked: db.prepare(
    'SELECT id FROM project_likes WHERE project_id = ? AND ip_hash = ? LIMIT 1'
  ),
  removeLike: db.prepare(
    'DELETE FROM project_likes WHERE project_id = ? AND ip_hash = ?'
  ),

  // ── Comments ──
  insertComment: db.prepare(
    'INSERT INTO comments (project_id, author_name, content, avatar_seed) VALUES (?, ?, ?, ?)'
  ),
  getCommentsByProject: db.prepare(
    'SELECT * FROM comments WHERE project_id = ? ORDER BY created_at DESC'
  ),
  countComments: db.prepare(
    'SELECT COUNT(*) as total FROM comments'
  ),

  // ── Contact Messages ──
  insertContact: db.prepare(
    'INSERT INTO contact_messages (name, email, subject, message) VALUES (?, ?, ?, ?)'
  ),
  getAllContacts: db.prepare(
    'SELECT * FROM contact_messages ORDER BY created_at DESC'
  ),

  // ── Impact Stats ──
  getAllStats: db.prepare(
    'SELECT * FROM impact_stats ORDER BY id ASC'
  ),
  updateStat: db.prepare(
    'UPDATE impact_stats SET value = value + ? WHERE stat_key = ?'
  )
};

module.exports = { db, queries };
