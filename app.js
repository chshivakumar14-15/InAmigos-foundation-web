/* ==========================================================================
   InAmigos Foundation — Frontend JavaScript
   All actions connect to Express backend via /api routes
   ========================================================================== */

const API = ''; // Same-origin — no prefix needed

/* ──────────────────────────────────────────────
   THEME TOGGLE (dark / light) — persisted in localStorage
   ────────────────────────────────────────────── */
const themeToggleBtn = document.getElementById('theme-toggle');
const savedTheme     = localStorage.getItem('theme') || 'dark';
document.body.className = savedTheme + '-theme';

themeToggleBtn?.addEventListener('click', () => {
  const isDark = document.body.classList.contains('dark-theme');
  const next   = isDark ? 'light' : 'dark';
  document.body.className = next + '-theme';
  localStorage.setItem('theme', next);
});

/* ──────────────────────────────────────────────
   MOBILE NAVIGATION
   ────────────────────────────────────────────── */
const mobileNavToggle = document.getElementById('mobile-nav-toggle');
const navbar          = document.getElementById('navbar');
const navLinks        = document.querySelectorAll('.nav-link');

mobileNavToggle?.addEventListener('click', () => {
  const open = navbar.classList.toggle('active');
  mobileNavToggle.classList.toggle('open', open);
  const bars = mobileNavToggle.querySelectorAll('.bar');
  bars[0].style.transform = open ? 'rotate(45deg) translate(5px, 6px)' : '';
  bars[1].style.opacity   = open ? '0' : '1';
  bars[2].style.transform = open ? 'rotate(-45deg) translate(5px, -6px)' : '';
});

navLinks.forEach(link => {
  link.addEventListener('click', () => {
    navbar?.classList.remove('active');
    mobileNavToggle?.classList.remove('open');
    mobileNavToggle?.querySelectorAll('.bar').forEach(b => {
      b.style.transform = '';
      b.style.opacity   = '1';
    });
    navLinks.forEach(nl => nl.classList.remove('active'));
    link.classList.add('active');
  });
});

// Highlight nav link based on scroll position
window.addEventListener('scroll', () => {
  const scrollPos = window.scrollY + 120;
  document.querySelectorAll('section[id]').forEach(section => {
    if (scrollPos >= section.offsetTop && scrollPos < section.offsetTop + section.offsetHeight) {
      navLinks.forEach(link => {
        link.classList.toggle('active', link.getAttribute('href') === '#' + section.id);
      });
    }
  });
}, { passive: true });

/* ──────────────────────────────────────────────
   SCROLL REVEAL (Intersection Observer)
   ────────────────────────────────────────────── */
const revealObserver = new IntersectionObserver((entries, obs) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('revealed');
      obs.unobserve(entry.target);
    }
  });
}, { threshold: 0.1 });

document.querySelectorAll('.scroll-reveal').forEach(el => revealObserver.observe(el));

/* ──────────────────────────────────────────────
   TOAST NOTIFICATION SYSTEM
   ────────────────────────────────────────────── */
function showToast(message, type = 'success') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.style.cssText = 'position:fixed;bottom:30px;right:30px;z-index:9999;display:flex;flex-direction:column;gap:10px;pointer-events:none;';
    document.body.appendChild(container);
  }
  const icon  = type === 'success' ? 'fa-circle-check' : type === 'error' ? 'fa-circle-xmark' : 'fa-circle-info';
  const color = type === 'success' ? '#10b981' : type === 'error' ? '#ef4444' : '#3b82f6';
  const toast = document.createElement('div');
  toast.style.cssText = `
    background:var(--bg2,#1e293b);border:1px solid ${color}44;border-left:4px solid ${color};
    color:var(--text-primary,#f8fafc);padding:14px 20px;border-radius:10px;font-size:0.9rem;
    font-family:'Outfit',sans-serif;display:flex;align-items:center;gap:10px;
    box-shadow:0 8px 24px rgba(0,0,0,0.3);pointer-events:auto;
    transform:translateX(120%);transition:transform 0.35s cubic-bezier(0.34,1.56,0.64,1);max-width:340px;
  `;
  toast.innerHTML = `<i class="fa-solid ${icon}" style="color:${color};font-size:1rem;flex-shrink:0;"></i><span>${message}</span>`;
  container.appendChild(toast);
  requestAnimationFrame(() => { toast.style.transform = 'translateX(0)'; });
  setTimeout(() => {
    toast.style.transform = 'translateX(120%)';
    setTimeout(() => toast.remove(), 400);
  }, 3500);
}

/* ──────────────────────────────────────────────
   LIVE IMPACT STATS — Fetched from /api/stats
   ────────────────────────────────────────────── */
let countTriggered = false;
const statCards = document.querySelectorAll('.stat-card');

function countUp(el, target) {
  if (!el) return;
  let current = 0;
  const step  = Math.max(1, Math.ceil(target / 80));
  const timer = setInterval(() => {
    current = Math.min(current + step, target);
    el.textContent = current.toLocaleString('en-IN');
    if (current >= target) clearInterval(timer);
  }, 20);
}

async function loadLiveStats() {
  try {
    const res  = await fetch(`${API}/api/stats`);
    if (!res.ok) return;
    const json = await res.json();
    if (!json.success || !json.data) return;

    const statsMap = {};
    (json.data.impact_stats || []).forEach(s => { statsMap[s.stat_key] = s.value; });

    const mapping = ['meals_served', 'children_educated', 'animals_helped', 'women_empowered'];
    statCards.forEach((card, i) => {
      if (mapping[i] && statsMap[mapping[i]] !== undefined) {
        card.setAttribute('data-target', statsMap[mapping[i]]);
      }
    });
  } catch (e) {
    // silently fall back to static data-target values in HTML
  }
}

const statsObserver = new IntersectionObserver((entries) => {
  if (entries[0].isIntersecting && !countTriggered) {
    countTriggered = true;
    statCards.forEach(card => {
      const target = parseInt(card.getAttribute('data-target') || '0', 10);
      countUp(card.querySelector('.stat-number'), target);
    });
  }
}, { threshold: 0.3 });

const statsSection = document.querySelector('.about-stats-container');
if (statsSection) statsObserver.observe(statsSection);
loadLiveStats();

/* ──────────────────────────────────────────────
   PROJECT LIKES — /api/like (toggle) + /api/likes (load)
   ────────────────────────────────────────────── */
async function loadAllLikes() {
  try {
    const res  = await fetch(`${API}/api/likes`);
    if (!res.ok) return;
    const json = await res.json();
    if (!json.success || !json.data) return;

    Object.entries(json.data).forEach(([pid, info]) => {
      document.querySelectorAll(`.like-btn[data-project="${pid}"]`).forEach(btn => {
        btn.classList.toggle('liked', info.liked);
      });
      document.querySelectorAll(`.like-count-badge[data-project="${pid}"]`).forEach(badge => {
        badge.textContent = info.count;
      });
    });
  } catch (e) { /* silently ignore */ }
}

async function toggleLike(projectId) {
  const btns   = document.querySelectorAll(`.like-btn[data-project="${projectId}"]`);
  const badges = document.querySelectorAll(`.like-count-badge[data-project="${projectId}"]`);
  btns.forEach(b => { b.disabled = true; });

  try {
    const res  = await fetch(`${API}/api/like`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ project_id: projectId, item_type: 'project' })
    });
    const json = await res.json();
    if (json.success) {
      btns.forEach(b => {
        b.classList.toggle('liked', json.data.liked);
        b.disabled = false;
      });
      badges.forEach(b => { b.textContent = json.data.count; });
      showToast(json.data.liked ? '❤️ Liked!' : '🤍 Like removed', 'success');
    } else {
      showToast(json.message || 'Could not process like.', 'error');
      btns.forEach(b => { b.disabled = false; });
    }
  } catch (e) {
    showToast('Connection error. Please try again.', 'error');
    btns.forEach(b => { b.disabled = false; });
  }
}

/* ──────────────────────────────────────────────
   COMMENTS — /api/comments/:id + /api/comment
   ────────────────────────────────────────────── */
async function loadComments(projectId) {
  const container = document.querySelector(`.comments-list[data-project="${projectId}"]`);
  if (!container) return;

  container.innerHTML = '<p class="comments-loading"><i class="fa-solid fa-circle-notch fa-spin"></i> Loading comments…</p>';

  try {
    const res  = await fetch(`${API}/api/comments/${encodeURIComponent(projectId)}`);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const json = await res.json();

    if (!json.success || !json.data || !json.data.length) {
      container.innerHTML = '<p class="no-comments">Be the first to comment on this project!</p>';
      return;
    }

    const COLORS = ['#0d9488','#3b82f6','#f97316','#ec4899','#10b981','#8b5cf6'];
    container.innerHTML = json.data.map((c, i) => {
      let dateStr = '';
      try { dateStr = new Date(c.created_at).toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' }); } catch(e) {}
      return `
        <div class="comment-item">
          <div class="comment-avatar" style="background:${COLORS[i % COLORS.length]};">${c.author_name.charAt(0).toUpperCase()}</div>
          <div class="comment-content">
            <div class="comment-header">
              <strong>${escHtml(c.author_name)}</strong>
              <span class="comment-date">${dateStr}</span>
            </div>
            <p>${escHtml(c.content)}</p>
          </div>
        </div>`;
    }).join('');
  } catch (e) {
    container.innerHTML = '<p class="no-comments" style="color:#ef4444;">Could not load comments. Please check your connection.</p>';
  }
}

async function postComment(projectId) {
  const nameInput  = document.querySelector(`.comment-name-input[data-project="${projectId}"]`);
  const textInput  = document.querySelector(`.comment-text-input[data-project="${projectId}"]`);
  const submitBtn  = document.querySelector(`.comment-submit-btn[data-project="${projectId}"]`);

  const name    = nameInput?.value.trim() || '';
  const content = textInput?.value.trim() || '';

  if (name.length < 2)    { showToast('Please enter your name (min 2 characters).', 'error'); return; }
  if (content.length < 3) { showToast('Please write a comment (min 3 characters).', 'error'); return; }

  if (submitBtn) { submitBtn.disabled = true; submitBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i>'; }

  try {
    const res  = await fetch(`${API}/api/comment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ project_id: projectId, author_name: name, content })
    });
    const json = await res.json();
    if (json.success) {
      if (nameInput) nameInput.value = '';
      if (textInput) textInput.value = '';
      showToast('✅ Comment posted!', 'success');
      loadComments(projectId);
    } else {
      showToast(json.message || 'Could not post comment.', 'error');
    }
  } catch (e) {
    showToast('Connection error. Please try again.', 'error');
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Post';
    }
  }
}

/* ──────────────────────────────────────────────
   PROJECT DETAIL MODAL
   ────────────────────────────────────────────── */
const projectDetails = {
  seva: {
    title:'Project Seva', badge:'Relief', bgClass:'bg-seva', tagClass:'tag-seva', icon:'fa-hand-holding-heart',
    description:'Project Seva provides immediate food security and essential relief to daily wagers, pavement dwellers, and displaced families. We believe in providing help with dignity.',
    focus:['Weekly hot food distribution to urban slum clusters.','Dry ration kit packing for underprivileged households.','Winter blanket distributions to homeless people.','Disaster relief during floods and regional calamities.'],
    story:'Last winter, our Seva teams distributed 15,000+ freshly cooked meals and over 500 insulated blankets to pavement dwellers, protecting vulnerable children and seniors during acute cold spells.'
  },
  bachpanshala: {
    title:'Project Bachpanshala', badge:'Education', bgClass:'bg-bachpan', tagClass:'tag-bachpan', icon:'fa-book-open-reader',
    description:'Bachpanshala sets up street classrooms for underprivileged children, teaching foundational reading, math, digital literacy, and creative skills through a joyful mentorship approach.',
    focus:['Street-school tutoring clinics for out-of-school children.','School supply kits distribution (bags, notebooks, stationery).','Digital orientation using portable tablets.','Mentorship, career counseling, and formal school enrollment support.'],
    story:'Amit, 8, a migrant laborer\'s child who had never attended school, joined Bachpanshala. Within 6 months he acquired literacy skills and was successfully enrolled in a Government Primary School.'
  },
  jeev: {
    title:'Project Jeev', badge:'Animal Welfare', bgClass:'bg-jeev', tagClass:'tag-jeev', icon:'fa-dog',
    description:'Project Jeev advocates for stray animals by running daily feeding drives, deploying reflective safety collars on road-risk strays, and coordinating emergency veterinary treatment.',
    focus:['Daily cooked meals distributed to stray dogs on fixed urban routes.','Reflective safety collaring to prevent road accidents.','Emergency veterinary care, vaccinations, and sterilization.','Promoting stray adoption and community foster circles.'],
    story:'Our volunteers rescued a dog hit by a vehicle at midnight. With emergency medical aid and 2 months of rehabilitation, he fully recovered and was adopted by a caring local family.'
  },
  udaan: {
    title:'Project Udaan', badge:"Women's Empowerment", bgClass:'bg-udaan', tagClass:'tag-udaan', icon:'fa-venus',
    description:'Udaan empowers women in rural localities through vocational training, financial literacy, business skills, and menstrual hygiene awareness campaigns.',
    focus:['Stitching and tailoring vocational training workshops.','Business basics, self-marketing, and bookkeeping skills.','Menstrual hygiene and reproductive health awareness sessions.','Distributing reusable sanitary napkin kits in rural schools.'],
    story:"Radha, a young mother of two, completed our 4-month tailoring course. Today she runs a home boutique, earning independently and funding her children's education."
  },
  prakriti: {
    title:'Project Prakriti', badge:'Environment', bgClass:'bg-prakriti', tagClass:'tag-prakriti', icon:'fa-leaf',
    description:'Prakriti restores ecological balance through urban plantation drives, water body cleanups, and inspiring communities to adopt eco-friendly, sustainable practices.',
    focus:['Reforestation campaigns planting native saplings (Neem, Peepal, Jamun).','Solid waste cleanups around lakes and public parks.','Plastic-reduction workshops in schools and communities.','Promoting home composting and kitchen gardening.'],
    story:'1,500 saplings were planted across barren school zones. With our community watering model, we achieved an 88% survival rate — creating vibrant green corridors in the city.'
  },
  vikas: {
    title:'Project Vikas', badge:'Skill Development', bgClass:'bg-vikas', tagClass:'tag-vikas', icon:'fa-briefcase',
    description:'Vikas is a structured internship and employability program bridging the gap between academic learning and real-world job readiness.',
    focus:['Digital internships in content writing, graphic design, and marketing.','Career bootcamps covering resume building and mock interviews.','Industry-expert mentorship for career decision-making.','Student leader training in event coordination and teamwork.'],
    story:'Anisha, an engineering student with zero corporate experience, completed a 3-month digital marketing internship at Vikas. Her portfolio landed her a placement at a national digital agency.'
  }
};

const projectModalBackdrop = document.getElementById('project-modal-backdrop');
const modalCloseBtn        = document.getElementById('modal-close-btn');
const modalBodyContent     = document.getElementById('modal-body-content');
let   currentModalProject  = null;

function openModal(projectId) {
  const data = projectDetails[projectId];
  if (!data) return;
  currentModalProject = projectId;

  modalBodyContent.innerHTML = `
    <div class="modal-proj-header">
      <div class="modal-proj-icon ${data.bgClass}"><i class="fa-solid ${data.icon}"></i></div>
      <div>
        <h3>${data.title}</h3>
        <span class="modal-p-tag ${data.tagClass}">${data.badge}</span>
      </div>
    </div>
    <p class="modal-desc">${data.description}</p>

    <h4 class="modal-section-title"><i class="fa-solid fa-bullseye"></i> Key Focus Areas</h4>
    <ul class="modal-list">${data.focus.map(f => `<li>${f}</li>`).join('')}</ul>

    <div class="modal-impact-story-box">
      <h5 class="story-heading"><i class="fa-solid fa-heart"></i> Highlight Story</h5>
      <p class="story-text">"${data.story}"</p>
    </div>

    <div class="modal-like-row">
      <button class="like-btn modal-like-btn" data-project="${projectId}" onclick="toggleLike('${projectId}')">
        <i class="fa-solid fa-heart"></i>
        <span class="like-count-badge" data-project="${projectId}">0</span> Likes
      </button>
      <button class="share-btn" onclick="shareProject('${escHtml(data.title)}')">
        <i class="fa-solid fa-share-nodes"></i> Share
      </button>
    </div>

    <div class="modal-comments-section">
      <h4 class="modal-section-title"><i class="fa-solid fa-comments"></i> Community Comments</h4>
      <div class="comments-list" data-project="${projectId}">
        <p class="comments-loading"><i class="fa-solid fa-circle-notch fa-spin"></i> Loading…</p>
      </div>
      <div class="comment-form">
        <input  type="text"  class="comment-name-input" data-project="${projectId}" placeholder="Your Name" maxlength="50">
        <textarea            class="comment-text-input" data-project="${projectId}" placeholder="Share your thoughts about this project…" rows="2" maxlength="500"></textarea>
        <button class="btn btn-primary btn-sm comment-submit-btn" data-project="${projectId}" onclick="postComment('${projectId}')">
          <i class="fa-solid fa-paper-plane"></i> Post
        </button>
      </div>
    </div>

    <div style="margin-top:24px;">
      <a href="#volunteer" class="btn btn-primary btn-full-width" onclick="closeModal()">
        <i class="fa-solid fa-handshake-angle"></i> Volunteer for ${data.title}
      </a>
    </div>
  `;

  projectModalBackdrop.classList.add('active');
  projectModalBackdrop.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  loadComments(projectId);
  loadAllLikes();
}

function closeModal() {
  projectModalBackdrop?.classList.remove('active');
  projectModalBackdrop?.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  currentModalProject = null;
}

function shareProject(title) {
  const url = window.location.href.split('#')[0];
  if (navigator.share) {
    navigator.share({ title: `InAmigos Foundation — ${title}`, url })
      .catch(() => {});
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(url)
      .then(() => showToast('🔗 Link copied to clipboard!', 'success'))
      .catch(() => showToast('Share link: ' + url, 'info'));
  } else {
    showToast('Share this page: ' + url, 'info');
  }
}

document.querySelectorAll('.btn-project-detail').forEach(btn => {
  btn.addEventListener('click', () => openModal(btn.getAttribute('data-project')));
});

modalCloseBtn?.addEventListener('click', closeModal);
projectModalBackdrop?.addEventListener('click', e => {
  if (e.target === projectModalBackdrop) closeModal();
});
window.addEventListener('keydown', e => {
  if (e.key === 'Escape' && projectModalBackdrop?.classList.contains('active')) closeModal();
});

/* ──────────────────────────────────────────────
   GALLERY FILTER + LIGHTBOX
   ────────────────────────────────────────────── */
const filterTabs       = document.querySelectorAll('.filter-tab');
const galleryCards     = document.querySelectorAll('.gallery-card');
const lightboxBackdrop = document.getElementById('lightbox-backdrop');
const lightboxImage    = document.getElementById('lightbox-image');
const lightboxCaption  = document.getElementById('lightbox-caption');

filterTabs.forEach(tab => {
  tab.addEventListener('click', () => {
    filterTabs.forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    const filter = tab.dataset.filter;
    galleryCards.forEach(card => {
      card.classList.toggle('hide', filter !== 'all' && card.dataset.category !== filter);
    });
  });
});

galleryCards.forEach(card => {
  card.addEventListener('click', () => {
    const img     = card.querySelector('img');
    const title   = card.querySelector('.gallery-title')?.textContent || '';
    const caption = card.querySelector('.gallery-caption')?.textContent || '';
    if (!img) return;
    lightboxImage.src = img.src;
    lightboxImage.alt = img.alt;
    if (lightboxCaption) lightboxCaption.innerHTML = `<strong>${escHtml(title)}</strong> — ${escHtml(caption)}`;
    lightboxBackdrop?.classList.add('active');
    document.body.style.overflow = 'hidden';
  });
});

function closeLightbox() {
  lightboxBackdrop?.classList.remove('active');
  document.body.style.overflow = '';
}

document.getElementById('lightbox-close-btn')?.addEventListener('click', closeLightbox);
lightboxBackdrop?.addEventListener('click', e => { if (e.target === lightboxBackdrop) closeLightbox(); });
window.addEventListener('keydown', e => {
  if (e.key === 'Escape' && lightboxBackdrop?.classList.contains('active')) closeLightbox();
});

/* ──────────────────────────────────────────────
   VOLUNTEER FORM — POST to /api/volunteer
   ────────────────────────────────────────────── */
const volunteerForm = document.getElementById('volunteer-form');
const formWrapper   = document.getElementById('volunteer-form-wrapper');

volunteerForm?.addEventListener('submit', async e => {
  e.preventDefault();

  // Clear previous validation states
  volunteerForm.querySelectorAll('.form-group').forEach(g => g.classList.remove('invalid'));

  const nameEl        = document.getElementById('vol-name');
  const emailEl       = document.getElementById('vol-email');
  const phoneEl       = document.getElementById('vol-phone');
  const projectEl     = document.getElementById('vol-project');
  const messageEl     = document.getElementById('vol-message');
  const involvementEl = volunteerForm.querySelector('input[name="involvement"]:checked');

  const emailRx = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  // FIX: strip ALL non-digits with /g flag before checking
  const phoneDigits = (phoneEl?.value || '').replace(/\D/g, '');

  let valid = true;
  if (!nameEl?.value.trim())                { nameEl.parentElement.classList.add('invalid');    valid = false; }
  if (!emailRx.test(emailEl?.value.trim())) { emailEl.parentElement.classList.add('invalid');   valid = false; }
  if (!/^\d{10}$/.test(phoneDigits))        { phoneEl.parentElement.classList.add('invalid');   valid = false; }
  if (!projectEl?.value)                    { projectEl.parentElement.classList.add('invalid'); valid = false; }
  if ((messageEl?.value.trim().length || 0) < 10) { messageEl.parentElement.classList.add('invalid'); valid = false; }

  if (!valid) {
    showToast('Please fix the highlighted fields.', 'error');
    return;
  }

  const submitBtn = document.getElementById('form-submit-btn');
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Submitting…';
  }

  try {
    const res  = await fetch(`${API}/api/volunteer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name:        nameEl.value.trim(),
        email:       emailEl.value.trim(),
        phone:       phoneDigits,
        project:     projectEl.value,
        involvement: involvementEl?.value || 'field',
        message:     messageEl.value.trim()
      })
    });
    const json = await res.json();

    if (json.success) {
      if (formWrapper) {
        formWrapper.innerHTML = `
          <div class="form-success-wrapper">
            <div class="success-icon-circle"><i class="fa-solid fa-heart-circle-check"></i></div>
            <h3>Application Submitted! 🎉</h3>
            <p>${json.message}</p>
            <p class="form-subtitle">Follow us and spread the word using <strong>#InAmigos</strong>!</p>
            <div style="display:flex;gap:12px;justify-content:center;margin-top:16px;flex-wrap:wrap;">
              <a href="https://instagram.com/inamigos" target="_blank" rel="noopener" class="btn btn-outline btn-sm"><i class="fa-brands fa-instagram"></i> Instagram</a>
              <a href="https://www.linkedin.com/company/inamigos-foundation" target="_blank" rel="noopener" class="btn btn-outline btn-sm"><i class="fa-brands fa-linkedin-in"></i> LinkedIn</a>
            </div>
          </div>`;
      }
    } else {
      showToast(json.message || 'Submission failed. Please try again.', 'error');
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<span>Submit Application</span> <i class="fa-solid fa-paper-plane"></i>';
      }
    }
  } catch (err) {
    showToast('Could not connect to server. Please check your connection.', 'error');
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<span>Submit Application</span> <i class="fa-solid fa-paper-plane"></i>';
    }
  }
});

// Live clear validation error on typing
volunteerForm?.querySelectorAll('input, select, textarea').forEach(input => {
  input.addEventListener('input', () => input.closest('.form-group')?.classList.remove('invalid'));
});

/* ──────────────────────────────────────────────
   NEWSLETTER — POST to /api/newsletter
   ────────────────────────────────────────────── */
async function subscribeNewsletter(email, btnEl) {
  const emailRx = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || !emailRx.test(email.trim())) {
    showToast('Please enter a valid email address.', 'error');
    return;
  }

  const orig = btnEl.innerHTML;
  btnEl.disabled = true;
  btnEl.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i>';

  try {
    const res  = await fetch(`${API}/api/newsletter`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim() })
    });
    const json = await res.json();
    showToast(json.message || (json.success ? '✅ Subscribed!' : 'Error subscribing.'), json.success ? 'success' : 'error');
    if (json.success) {
      const input = btnEl.closest('.newsletter-wrap')?.querySelector('input');
      if (input) input.value = '';
    }
  } catch (e) {
    showToast('Connection error. Please try again.', 'error');
  } finally {
    btnEl.disabled = false;
    btnEl.innerHTML = orig;
  }
}

/* ──────────────────────────────────────────────
   CONTACT FORM — POST to /api/contact
   FIX: this was MISSING entirely — added here
   ────────────────────────────────────────────── */
const contactForm = document.getElementById('contact-form');
contactForm?.addEventListener('submit', async e => {
  e.preventDefault();

  const nameEl    = document.getElementById('con-name')    || document.getElementById('contact-name');
  const emailEl   = document.getElementById('con-email')   || document.getElementById('contact-email');
  const subjectEl = document.getElementById('con-subject') || document.getElementById('contact-subject');
  const messageEl = document.getElementById('con-message') || document.getElementById('contact-message');
  const submitBtn = contactForm.querySelector('[type="submit"]');

  const emailRx = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  let valid = true;

  contactForm.querySelectorAll('.form-group').forEach(g => g.classList.remove('invalid'));

  if (!nameEl?.value.trim())                { nameEl?.closest('.form-group')?.classList.add('invalid');    valid = false; }
  if (!emailRx.test(emailEl?.value.trim())) { emailEl?.closest('.form-group')?.classList.add('invalid');   valid = false; }
  if ((messageEl?.value.trim().length || 0) < 5) { messageEl?.closest('.form-group')?.classList.add('invalid'); valid = false; }

  if (!valid) { showToast('Please fill in all required fields correctly.', 'error'); return; }

  if (submitBtn) { submitBtn.disabled = true; submitBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Sending…'; }

  try {
    const res  = await fetch(`${API}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name:    nameEl.value.trim(),
        email:   emailEl.value.trim(),
        subject: subjectEl?.value.trim() || 'General Enquiry',
        message: messageEl.value.trim()
      })
    });
    const json = await res.json();
    if (json.success) {
      showToast(json.message, 'success');
      contactForm.reset();
    } else {
      showToast(json.message || 'Could not send message. Please try again.', 'error');
    }
  } catch (err) {
    showToast('Connection error. Please try again.', 'error');
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<span>Send Message</span> <i class="fa-solid fa-paper-plane"></i>';
    }
  }
});

/* ──────────────────────────────────────────────
   DONATION IMPACT CALCULATOR — POST to /api/donate
   ────────────────────────────────────────────── */
const donationSlider   = document.getElementById('donation-slider');
const sliderValDisplay = document.getElementById('slider-val-display');
const presetBtns       = document.querySelectorAll('.preset-btn');
const impactIcon       = document.getElementById('impact-icon');
const impactTitle      = document.getElementById('impact-title');
const impactStat       = document.getElementById('impact-stat');
const impactText       = document.getElementById('impact-text');

const impactMap = [
  { min:200,   max:499,   project:'jeev',        title:'Project Jeev',            stat:'Feeds 5 stray animals for a day',           icon:'fa-paw',           colorClass:'bg-jeev',    accent:'var(--color-jeev)',    text:'Provides freshly cooked meals across our daily feeding rounds for stray dogs and cows.' },
  { min:500,   max:999,   project:'seva',         title:'Project Seva',            stat:'Feeds 10 hungry children',                   icon:'fa-bowl-food',    colorClass:'bg-seva',    accent:'var(--color-seva)',    text:'Provides warm lunches (rice, lentils, vegetables) for children living in local urban slums.' },
  { min:1000,  max:2499,  project:'bachpanshala', title:'Project Bachpanshala',    stat:'Provides school kits for 2 children',        icon:'fa-graduation-cap',colorClass:'bg-bachpan', accent:'var(--color-bachpan)', text:'Buys complete study packs: backpacks, notebooks, pencil sets, water bottles, and reading guides.' },
  { min:2500,  max:4999,  project:'udaan',        title:'Project Udaan',           stat:"Sponsors 1 woman's vocational kit",          icon:'fa-venus',        colorClass:'bg-udaan',   accent:'var(--color-udaan)',   text:'Covers tailoring training materials and a 6-month eco-friendly sanitary hygiene kit.' },
  { min:5000,  max:9999,  project:'prakriti',     title:'Project Prakriti',        stat:'Plants & cares for 50 saplings',             icon:'fa-leaf',         colorClass:'bg-prakriti',accent:'var(--color-prakriti)',text:'Sponsors native saplings, organic compost, tree guards, and local care coordination.' },
  { min:10000, max:999999,project:'bachpanshala', title:'Annual Bachpanshala Scholarship', stat:'Sponsors full-year education of 1 child', icon:'fa-school',      colorClass:'bg-vikas',   accent:'var(--color-vikas)',   text:'Covers school uniforms, textbooks, shoes, tuition fees, and computer class access for one year.' }
];

function updateImpact(value) {
  const v = parseInt(value) || 1000;
  if (sliderValDisplay) sliderValDisplay.textContent = v.toLocaleString('en-IN');
  const impact = impactMap.find(m => v >= m.min && v <= m.max) || impactMap[impactMap.length - 1];

  [impactIcon, impactTitle, impactStat, impactText].forEach(el => {
    if (el) { el.style.opacity = '0'; el.style.transform = 'translateY(6px)'; }
  });

  setTimeout(() => {
    if (impactIcon)  { impactIcon.className = `impact-icon-circle ${impact.colorClass}`; impactIcon.innerHTML = `<i class="fa-solid ${impact.icon}"></i>`; }
    if (impactTitle) impactTitle.textContent = impact.title;
    if (impactStat)  { impactStat.textContent = impact.stat; impactStat.style.color = impact.accent; }
    if (impactText)  impactText.textContent = impact.text;
    [impactIcon, impactTitle, impactStat, impactText].forEach(el => {
      if (el) { el.style.transition = 'all 0.25s ease'; el.style.opacity = '1'; el.style.transform = 'translateY(0)'; }
    });
  }, 150);
}

donationSlider?.addEventListener('input', e => {
  updateImpact(e.target.value);
  presetBtns.forEach(b => b.classList.toggle('active', parseInt(b.dataset.value) === parseInt(e.target.value)));
});

presetBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    presetBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    if (donationSlider) donationSlider.value = btn.dataset.value;
    updateImpact(btn.dataset.value);
  });
});

document.getElementById('donate-submit-btn')?.addEventListener('click', () => {
  const amount = parseInt(donationSlider?.value || 1000);
  const impact = impactMap.find(m => amount >= m.min && amount <= m.max) || impactMap[impactMap.length - 1];
  openDonationModal(amount, impact.project, impact.stat);
});

function openDonationModal(amount, project, statLabel) {
  document.getElementById('donation-mini-modal')?.remove();

  const modal = document.createElement('div');
  modal.id = 'donation-mini-modal';
  modal.innerHTML = `
    <div class="donation-modal-backdrop" onclick="document.getElementById('donation-mini-modal').remove()"></div>
    <div class="donation-modal-box glass-panel">
      <button class="modal-close-btn" onclick="document.getElementById('donation-mini-modal').remove()">×</button>
      <div class="donation-modal-header">
        <div class="impact-icon-circle bg-seva" style="margin:0 auto 12px;"><i class="fa-solid fa-heart"></i></div>
        <h3>Confirm Your Support</h3>
        <p>₹<strong>${amount.toLocaleString('en-IN')}</strong> → ${escHtml(statLabel)}</p>
      </div>
      <div id="donation-form-inner">
        <div class="form-group">
          <label>Your Name (optional)</label>
          <input type="text" id="don-name" placeholder="Anonymous Supporter">
        </div>
        <div class="form-group">
          <label>Email (for confirmation)</label>
          <input type="email" id="don-email" placeholder="you@example.com">
        </div>
        <button id="don-confirm-btn" class="btn btn-primary btn-full-width">
          <i class="fa-solid fa-heart-circle-check"></i> Confirm Donation Interest
        </button>
        <p style="font-size:0.8rem;color:var(--text-muted);text-align:center;margin-top:12px;">
          <i class="fa-solid fa-lock" style="color:var(--primary);"></i>
          This registers your interest. Our team will contact you with payment details. 80G tax benefit applicable.
        </p>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  document.getElementById('don-confirm-btn').addEventListener('click', async () => {
    const btn    = document.getElementById('don-confirm-btn');
    const donAmt = amount;
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Saving…';

    try {
      const res  = await fetch(`${API}/api/donate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name:    (document.getElementById('don-name')?.value || 'Anonymous').trim(),
          email:   (document.getElementById('don-email')?.value || '').trim(),
          amount:  donAmt,
          project
        })
      });
      const json = await res.json();
      modal.remove();
      showToast(json.message || (json.success ? '✅ Donation interest registered!' : 'Error.'), json.success ? 'success' : 'error');
    } catch (err) {
      modal.remove();
      showToast('Connection error. Please try again.', 'error');
    }
  });
}

/* ──────────────────────────────────────────────
   UTILITY: HTML escape to prevent XSS
   ────────────────────────────────────────────── */
function escHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* ──────────────────────────────────────────────
   INIT
   ────────────────────────────────────────────── */
window.addEventListener('DOMContentLoaded', () => {
  loadAllLikes();
  // FIX: guard updateImpact — only call if slider exists on page
  if (donationSlider) updateImpact(donationSlider.value || 1000);
});
