const express = require('express');
const cors    = require('cors');
const path    = require('path');
const crypto  = require('crypto');
const { queries } = require('./database');

const app  = express();
const PORT = process.env.PORT || 3000;

// ─────────────────────────────────────────────
//  MIDDLEWARE
// ─────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files (index.html, styles.css, app.js, etc.)
app.use(express.static(path.join(__dirname)));

// ─────────────────────────────────────────────
//  HELPERS
// ─────────────────────────────────────────────

// FIX: req.connection is deprecated in Node 18+ → use req.socket
function getIpHash(req) {
  const raw = req.headers['x-forwarded-for']
    ? req.headers['x-forwarded-for'].split(',')[0].trim()
    : (req.socket ? req.socket.remoteAddress : null) || 'unknown';
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function apiSuccess(res, data, message = 'Success') {
  return res.json({ success: true, message, data });
}
function apiError(res, message = 'An error occurred', status = 400) {
  return res.status(status).json({ success: false, message });
}

// Email regex
const emailRx = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ─────────────────────────────────────────────
//  API ROUTES  (all /api/* before catch-all)
// ─────────────────────────────────────────────

/* ── 1. VOLUNTEER APPLICATION ── */
app.post('/api/volunteer', (req, res) => {
  try {
    const { name, email, phone, project, involvement, message } = req.body;

    if (!name || !email || !phone || !project || !involvement || !message) {
      return apiError(res, 'All fields are required.');
    }
    if (!emailRx.test(email.trim())) {
      return apiError(res, 'Invalid email address.');
    }
    // FIX: strip ALL non-digits before checking length (was /\D/ → only stripped first)
    const digitsOnly = phone.replace(/\D/g, '');
    if (!/^\d{10}$/.test(digitsOnly)) {
      return apiError(res, 'Phone must be 10 digits.');
    }
    if (message.trim().length < 10) {
      return apiError(res, 'Please write a more detailed motivation (min 10 chars).');
    }
    const allowed = ['seva','bachpanshala','jeev','udaan','prakriti','vikas'];
    if (!allowed.includes(project)) {
      return apiError(res, 'Invalid project selection.');
    }
    if (!['field','virtual'].includes(involvement)) {
      return apiError(res, 'Invalid involvement mode.');
    }

    const result = queries.insertVolunteer.run(
      name.trim(), email.trim().toLowerCase(), digitsOnly,
      project, involvement, message.trim()
    );

    if (project === 'udaan') {
      queries.updateStat.run(1, 'women_empowered');
    }

    return apiSuccess(res, { id: result.lastInsertRowid },
      `Thank you ${name.trim().split(' ')[0]}! Your application has been received. We will contact you within 48 hours.`
    );
  } catch (err) {
    console.error('[POST /api/volunteer]', err.message);
    return apiError(res, 'Server error saving application. Please try again.', 500);
  }
});

/* ── 2. DONATION INTEREST ── */
app.post('/api/donate', (req, res) => {
  try {
    const { name, email, amount, project } = req.body;
    const parsedAmount = parseInt(amount);

    if (!amount || isNaN(parsedAmount) || parsedAmount < 1) {
      return apiError(res, 'Please provide a valid donation amount (minimum ₹1).');
    }
    if (parsedAmount > 10000000) {
      return apiError(res, 'Amount exceeds maximum allowed.');
    }
    if (!project) {
      return apiError(res, 'Please specify a project to support.');
    }
    // FIX: validate email only if provided (it's optional)
    const cleanEmail = (email || '').trim().toLowerCase();
    if (cleanEmail && !emailRx.test(cleanEmail)) {
      return apiError(res, 'Invalid email address.');
    }

    const result = queries.insertDonation.run(
      (name || 'Anonymous').trim(),
      cleanEmail,
      parsedAmount,
      project
    );

    if (project === 'seva' || project === 'general') {
      const meals = Math.floor(parsedAmount / 50);
      if (meals > 0) queries.updateStat.run(meals, 'meals_served');
    }
    if (project === 'bachpanshala') {
      queries.updateStat.run(1, 'children_educated');
    }

    return apiSuccess(res, { id: result.lastInsertRowid },
      `Thank you for your generous support of ₹${parsedAmount.toLocaleString('en-IN')}! Your donation interest has been registered. Our team will contact you shortly.`
    );
  } catch (err) {
    console.error('[POST /api/donate]', err.message);
    return apiError(res, 'Server error saving donation. Please try again.', 500);
  }
});

/* ── 3. NEWSLETTER SUBSCRIPTION ── */
app.post('/api/newsletter', (req, res) => {
  try {
    const { email } = req.body;

    if (!email || !emailRx.test(email.trim())) {
      return apiError(res, 'Please provide a valid email address.');
    }

    const result = queries.insertNewsletter.run(email.trim().toLowerCase());

    if (result.changes === 0) {
      return apiSuccess(res, {}, "You're already subscribed! We'll keep sending you updates.");
    }

    return apiSuccess(res, {},
      'Successfully subscribed! You will receive updates about InAmigos campaigns and events.'
    );
  } catch (err) {
    console.error('[POST /api/newsletter]', err.message);
    return apiError(res, 'Server error. Please try again.', 500);
  }
});

/* ── 4. LIKE A PROJECT (TOGGLE) ── */
app.post('/api/like', (req, res) => {
  try {
    const { project_id, item_type } = req.body;

    if (!project_id || typeof project_id !== 'string' || project_id.trim() === '') {
      return apiError(res, 'project_id is required.');
    }

    const pid    = project_id.trim().toLowerCase();
    const ipHash = getIpHash(req);
    const existing = queries.checkLiked.get(pid, ipHash);

    let liked;
    if (existing) {
      queries.removeLike.run(pid, ipHash);
      liked = false;
    } else {
      queries.insertLike.run(pid, item_type || 'project', ipHash);
      liked = true;
    }

    const countRow = queries.getLikesForProject.get(pid);
    return apiSuccess(res, { liked, count: countRow ? countRow.count : 0 },
      liked ? 'Liked!' : 'Like removed.'
    );
  } catch (err) {
    console.error('[POST /api/like]', err.message);
    return apiError(res, 'Server error toggling like.', 500);
  }
});

/* ── 5. GET ALL LIKES ── */
app.get('/api/likes', (req, res) => {
  try {
    const ipHash = getIpHash(req);
    const all    = queries.countLikes.all();

    const result = {};
    all.forEach(row => {
      const liked = !!queries.checkLiked.get(row.project_id, ipHash);
      result[row.project_id] = { count: row.count, liked };
    });

    return apiSuccess(res, result);
  } catch (err) {
    console.error('[GET /api/likes]', err.message);
    return apiError(res, 'Server error fetching likes.', 500);
  }
});

/* ── 6. POST A COMMENT ── */
app.post('/api/comment', (req, res) => {
  try {
    const { project_id, author_name, content } = req.body;

    if (!project_id || !author_name || !content) {
      return apiError(res, 'project_id, author_name, and content are all required.');
    }
    if (author_name.trim().length < 2) {
      return apiError(res, 'Name must be at least 2 characters.');
    }
    if (content.trim().length < 3) {
      return apiError(res, 'Comment is too short. Please write something meaningful.');
    }
    if (content.trim().length > 500) {
      return apiError(res, 'Comment is too long. Maximum 500 characters.');
    }

    const avatarSeed = author_name.trim().toLowerCase().replace(/\s+/g, '');
    const result = queries.insertComment.run(
      project_id.trim(), author_name.trim(), content.trim(), avatarSeed
    );

    const newComment = {
      id:          result.lastInsertRowid,
      project_id:  project_id.trim(),
      author_name: author_name.trim(),
      content:     content.trim(),
      avatar_seed: avatarSeed,
      created_at:  new Date().toISOString()
    };

    return apiSuccess(res, newComment, 'Comment posted successfully!');
  } catch (err) {
    console.error('[POST /api/comment]', err.message);
    return apiError(res, 'Server error posting comment.', 500);
  }
});

/* ── 7. GET COMMENTS FOR A PROJECT ── */
app.get('/api/comments/:project_id', (req, res) => {
  try {
    const pid = (req.params.project_id || '').trim();
    if (!pid) return apiError(res, 'project_id parameter is required.');
    const comments = queries.getCommentsByProject.all(pid);
    return apiSuccess(res, comments);
  } catch (err) {
    console.error('[GET /api/comments]', err.message);
    return apiError(res, 'Server error fetching comments.', 500);
  }
});

/* ── 8. LIVE IMPACT STATS ── */
app.get('/api/stats', (req, res) => {
  try {
    const impact_stats    = queries.getAllStats.all();
    const volCount        = queries.countVolunteers.get();
    const donTotal        = queries.totalDonationInterest.get();
    const subCount        = queries.countNewsletter.get();
    const comCount        = queries.countComments.get();

    return apiSuccess(res, {
      impact_stats,
      volunteer_count:  volCount.total  || 0,
      donation_total:   donTotal.total  || 0,
      subscriber_count: subCount.total  || 0,
      comment_count:    comCount.total  || 0
    });
  } catch (err) {
    console.error('[GET /api/stats]', err.message);
    return apiError(res, 'Server error fetching stats.', 500);
  }
});

/* ── 9. CONTACT MESSAGE ── */
app.post('/api/contact', (req, res) => {
  try {
    const { name, email, subject, message } = req.body;

    if (!name || !name.trim()) {
      return apiError(res, 'Name is required.');
    }
    if (!email || !emailRx.test(email.trim())) {
      return apiError(res, 'A valid email address is required.');
    }
    if (!message || message.trim().length < 5) {
      return apiError(res, 'Message is required (minimum 5 characters).');
    }

    queries.insertContact.run(
      name.trim(),
      email.trim().toLowerCase(),
      (subject || 'General Enquiry').trim(),
      message.trim()
    );

    return apiSuccess(res, {},
      'Your message has been received! We will respond within 24–48 hours.'
    );
  } catch (err) {
    console.error('[POST /api/contact]', err.message);
    return apiError(res, 'Server error saving message. Please try again.', 500);
  }
});

// ─────────────────────────────────────────────
//  ADMIN ROUTES
// ─────────────────────────────────────────────

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'admin.html'));
});

/* ── ADMIN API: All data in one call ── */
app.get('/api/admin/all', (req, res) => {
  try {
    const volunteers     = queries.getAllVolunteers.all();
    const donations      = queries.getAllDonations.all();
    const contacts       = queries.getAllContacts.all();
    const subscribers    = queries.getAllSubscribers.all();
    const subCount       = queries.countNewsletter.get();
    const impact_stats   = queries.getAllStats.all();
    const allLikes       = queries.countLikes.all();
    const commentCount   = queries.countComments.get();
    const totalDonation  = queries.totalDonationInterest.get();

    return apiSuccess(res, {
      volunteers,
      donations,
      contacts,
      subscribers,
      impact_stats,
      likes:            allLikes,
      subscriber_count: subCount.total     || 0,
      comment_count:    commentCount.total || 0,
      donation_total:   totalDonation.total|| 0
    });
  } catch (err) {
    console.error('[GET /api/admin/all]', err.message);
    return apiError(res, 'Server error fetching admin data.', 500);
  }
});

// ─────────────────────────────────────────────
//  CATCH-ALL → index.html (SPA fallback)
//  FIX: exclude /api/ paths to avoid masking API 404s
// ─────────────────────────────────────────────
app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ success: false, message: 'API endpoint not found.' });
  }
  res.sendFile(path.join(__dirname, 'index.html'));
});

// ─────────────────────────────────────────────
//  GLOBAL ERROR HANDLER
// ─────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('[Unhandled Error]', err.stack);
  res.status(500).json({ success: false, message: 'An unexpected server error occurred.' });
});

// ─────────────────────────────────────────────
//  START
// ─────────────────────────────────────────────
app.listen(PORT, () => {
  console.log('');
  console.log('╔══════════════════════════════════════════════╗');
  console.log('║    InAmigos Foundation — Server Running      ║');
  console.log('╠══════════════════════════════════════════════╣');
  console.log(`║  🌐 Website  →  http://localhost:${PORT}         ║`);
  console.log(`║  🛠️  Admin    →  http://localhost:${PORT}/admin   ║`);
  console.log(`║  📡 API Base →  http://localhost:${PORT}/api      ║`);
  console.log('╚══════════════════════════════════════════════╝');
  console.log('');
});
