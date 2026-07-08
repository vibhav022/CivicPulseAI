/* ============================================================================
   CivicPulse AI — main application logic (vanilla JS)
============================================================================ */
(function () {
  const { C, WA, URGENCY_STYLE, STATUS_STYLE, MAP_MARKER, CATEGORY_ICON,
    TRACKER_STAGES, ADMIN_STATUS_OPTIONS, DEPARTMENTS, LOG_TYPES,
    SIMULATED_INCOMING, ADMIN_PHONE, CATEGORY_LOGIC, AUTH_USERS } = CP;

  /* ------------------------------------------------------------------ STATE */
  const state = {
    complaints: CP.COMPLAINTS.map((c) => ({ ...c })),
    result: null,
    trackedId: CP.COMPLAINTS[0].id,
    commLog: [],
    dashFilter: "All",
    adminFilter: "Active",
    mapFilter: "All Issues",
    mapPinned: null,
    expandedAdmin: CP.COMPLAINTS[0].id,
    adminSms: "CivicPulse Alert: Critical complaint CP-2026-IND-0142 from Vijay Nagar, Ward 12. Issue: No water supply for 5 days. Category: Water Supply. Suggested Dept: Water Board. Priority Score: 92/100.",
    citizenSms: "Your complaint CP-2026-IND-0142 is now marked as Work Started. Assigned department: Water Supply Department. Estimated resolution: 24-48 hours. - CivicPulse Team",
    session: null, // { role: 'admin'|'citizen', name, username }
  };
  let simIndex = 0;
  let toastTimer = null;
  const SESSION_KEY = "civicpulse_session";

  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  /* --------------------------------------------------------- SHARED HELPERS */
  function catIcon(cat) { return CATEGORY_ICON[cat] || "fa-circle-dot"; }
  function badge(label, style) { return `<span class="badge" style="color:${style.fg};background:${style.bg}">${esc(label)}</span>`; }
  function stageIndexToStatusStyle(i) { if (i >= 4) return STATUS_STYLE.Resolved; if (i === 3) return STATUS_STYLE["In Progress"]; return STATUS_STYLE.Pending; }
  function statusFromStage(i) { return i >= 4 ? "Resolved" : i >= 1 ? "In Progress" : "Pending"; }

  function radar(score, urgency, size) {
    const stroke = size * 0.09, r = (size - stroke) / 2, circ = 2 * Math.PI * r;
    const pct = Math.max(0, Math.min(100, score)) / 100;
    const color = (URGENCY_STYLE[urgency] || URGENCY_STYLE.Medium).fg;
    return `<div class="radar" style="width:${size}px;height:${size}px">
      <svg width="${size}" height="${size}" style="transform:rotate(-90deg)">
        <circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="${C.line}" stroke-width="${stroke}"/>
        <circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}"
          stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${circ*(1-pct)}"
          style="transition:stroke-dashoffset 900ms cubic-bezier(.4,0,.2,1)"/>
      </svg>
      <div class="radar-txt">
        <span class="radar-score" style="font-size:${size*0.26}px">${score}</span>
        <span class="radar-max" style="font-size:${size*0.11}px">/100</span>
      </div></div>`;
  }

  /* --------------------------------------------------- WHATSAPP / SMS UTILS */
  const toWaNumber = (p) => String(p || "").replace(/[^\d]/g, "");
  function openWhatsApp(phone, msg) {
    window.open(`https://wa.me/${toWaNumber(phone)}?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
  }
  function buildAdminMessage(c) {
    return `CivicPulse Alert: ${c.urgency} complaint ${c.id} from ${c.area}, Ward ${c.ward}. Issue: ${c.title}. Category: ${c.category}. Suggested Dept: ${c.dept}. Priority Score: ${c.priority}/100. Citizen: ${c.citizenName} (${c.phone}).`;
  }
  function buildCitizenMessage(c, u) {
    const status = ADMIN_STATUS_OPTIONS[u.stageIndex] || ADMIN_STATUS_OPTIONS[0];
    return `Your complaint ${c.id} is now marked as ${status}. Assigned department: ${u.assignedDept}. Estimated resolution: ${u.eta || c.eta}. - CivicPulse Team`;
  }

  /* ---------------------------------------------------------- COMM LOG */
  function logEvent(complaintId, type) {
    state.commLog.unshift({
      logId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      complaintId, type,
      timeLabel: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    });
    state.commLog = state.commLog.slice(0, 60);
    renderCommLog();
  }

  /* ------------------------------------------------- SMOOTH SCROLL / NAV */
  function scrollTo(id) { document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }); }

  /* ====================================================================== */
  /*  AUTH / SESSION — Admin vs Citizen                                     */
  /* ====================================================================== */
  function loadSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) state.session = JSON.parse(raw);
    } catch (e) { state.session = null; }
  }
  function saveSession() {
    try {
      if (state.session) localStorage.setItem(SESSION_KEY, JSON.stringify(state.session));
      else localStorage.removeItem(SESSION_KEY);
    } catch (e) {}
  }
  function isAdmin() { return !!state.session && state.session.role === "admin"; }

  function login(role, username, password) {
    const user = AUTH_USERS.find(
      (u) => u.role === role && u.username === username && u.password === password
    );
    if (!user) return { ok: false, error: "Invalid username or password for this role." };
    state.session = { role: user.role, name: user.name, username: user.username };
    saveSession();
    applyRoleAccess();
    return { ok: true, role: user.role };
  }
  function logout() {
    state.session = null;
    saveSession();
    applyRoleAccess();
    scrollTo("home");
  }

  /* Applies role-based visibility across the app.
     - Admin: sees admin content + admin nav shortcut, lands on Admin section.
     - Citizen / guest: admin console shows a login gate; normal view only. */
  function applyRoleAccess() {
    const admin = isAdmin();
    const chip = $("#session-chip");
    const loginBtn = $("#open-login-btn");
    const adminNavBtn = $("#admin-console-btn");
    const gate = $("#admin-gate");
    const content = $("#admin-content");

    // Session chip / login button toggle
    if (state.session) {
      chip.hidden = false;
      loginBtn.hidden = true;
      chip.classList.toggle("is-admin", admin);
      chip.classList.toggle("is-citizen", !admin);
      $("#session-label").textContent = `${state.session.name} · ${admin ? "Admin" : "Citizen"}`;
    } else {
      chip.hidden = true;
      loginBtn.hidden = false;
      chip.classList.remove("is-admin", "is-citizen");
    }

    // Admin nav shortcut only for admins
    if (adminNavBtn) adminNavBtn.hidden = !admin;

    // Admin section: content vs login gate
    if (gate && content) {
      gate.hidden = admin;
      content.hidden = !admin;
    }

    // If admin just logged in, render admin widgets (they were hidden before)
    if (admin) {
      initAdminFilters(); renderAdminQueue(); renderSms(); renderCommLog();
    }
  }

  /* ---- LOGIN MODAL ---- */
  const LoginModal = (function () {
    let root, activeRole = "citizen";

    function open(preferRole) {
      activeRole = preferRole || "citizen";
      root = $("#login-modal-root");
      root.innerHTML = template();
      bind();
    }
    function close() { if (root) root.innerHTML = ""; }

    function template() {
      return `<div class="login-overlay" id="login-overlay">
        <div class="login-modal" role="dialog" aria-modal="true" aria-label="Login">
          <div class="login-header">
            <div class="lh-title"><span class="lh-badge"><i class="fa-solid fa-right-to-bracket"></i></span> Log in to CivicPulse</div>
            <button class="login-close" id="login-close"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="login-body">
            <div class="role-tabs">
              <button class="role-tab" data-role="citizen"><i class="fa-solid fa-user"></i> Citizen</button>
              <button class="role-tab" data-role="admin"><i class="fa-solid fa-user-shield"></i> Admin</button>
            </div>
            <div class="login-error" id="login-error" style="display:none"></div>
            <form id="login-form">
              <div class="login-field">
                <label for="login-user">Username</label>
                <input id="login-user" autocomplete="username" placeholder="Enter username" />
              </div>
              <div class="login-field">
                <label for="login-pass">Password</label>
                <input id="login-pass" type="password" autocomplete="current-password" placeholder="Enter password" />
              </div>
              <button type="submit" class="btn btn-blue login-submit"><i class="fa-solid fa-right-to-bracket"></i> Log in</button>
            </form>
            <div class="login-hint">
              <b>Demo accounts</b><br/>
              Admin — <code>admin</code> / <code>admin123</code><br/>
              Citizen — <code>citizen</code> / <code>citizen123</code>
            </div>
          </div>
        </div>
      </div>`;
    }

    function setRole(role) {
      activeRole = role;
      document.querySelectorAll(".role-tab").forEach((t) => t.classList.toggle("active", t.dataset.role === role));
    }

    function bind() {
      setRole(activeRole);
      $("#login-close").addEventListener("click", close);
      $("#login-overlay").addEventListener("click", (e) => { if (e.target.id === "login-overlay") close(); });
      document.querySelectorAll(".role-tab").forEach((t) => t.addEventListener("click", () => setRole(t.dataset.role)));
      $("#login-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const u = $("#login-user").value.trim();
        const p = $("#login-pass").value;
        const err = $("#login-error");
        const res = login(activeRole, u, p);
        if (!res.ok) {
          err.style.display = "flex";
          err.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> ${esc(res.error)}`;
          return;
        }
        close();
        // Role-based landing: admin -> Admin section, citizen -> intake/home
        if (res.role === "admin") { setTimeout(() => scrollTo("admin"), 120); }
        else { setTimeout(() => scrollTo("intake"), 120); }
      });
      setTimeout(() => $("#login-user")?.focus(), 60);
    }

    return { open, close };
  })();

  /* Wire nav buttons — includes admin-access guarding */
  function wireNav() {
    document.querySelectorAll("[data-nav]").forEach((b) => b.addEventListener("click", () => {
      const target = b.dataset.nav;
      // Guard the Admin section — non-admins are prompted to log in.
      if (target === "admin" && !isAdmin()) {
        scrollTo("admin"); // shows the login gate
        return;
      }
      scrollTo(target);
    }));

    $("#open-login-btn").addEventListener("click", () => LoginModal.open("citizen"));
    $("#logout-btn").addEventListener("click", logout);
    $("#hero-admin-btn").addEventListener("click", () => {
      if (isAdmin()) scrollTo("admin"); else LoginModal.open("admin");
    });
    $("#admin-console-btn").addEventListener("click", () => scrollTo("admin"));
    $("#admin-gate-login").addEventListener("click", () => LoginModal.open("admin"));
  }

  /* ================================================================ INTAKE */
  function initIntakeStatics() {
    const stateSel = $("#f-state");
    CP.INDIAN_STATES.forEach((s) => stateSel.appendChild(el("option", null, s)));
    const catSel = $("#f-category");
    CP.CATEGORIES.forEach((c) => catSel.appendChild(new Option(c, c)));
    const chips = $("#sample-chips");
    CP.SAMPLE_CHIPS.forEach((chip) => {
      const b = el("button", "chip", esc(chip));
      b.addEventListener("click", () => { $("#f-desc").value = chip; });
      chips.appendChild(b);
    });
  }

  function getForm() {
    return {
      name: $("#f-name").value, phone: $("#f-phone").value, emailid: $("#f-email").value,
      state: $("#f-state").value, city: $("#f-city").value, pincode: $("#f-pincode").value,
      ward: $("#f-ward").value, area: $("#f-area").value, category: $("#f-category").value,
      description: $("#f-desc").value,
    };
  }

  function analyzeForm(form, opts = {}) {
    const text = (form.description || "").toLowerCase();
    let match = null;
    for (const key in CATEGORY_LOGIC) { if (text.includes(key)) { match = CATEGORY_LOGIC[key]; break; } }
    if (!match) {
      const byCat = Object.values(CATEGORY_LOGIC).find((v) => v.category === form.category);
      match = byCat || { category: form.category, dept: "General Administration", action: "Route to relevant department for review", base: 60 };
    }
    const variance = (text.length % 7) - 3;
    const priority = opts.priority != null ? opts.priority : Math.max(35, Math.min(98, match.base + variance));
    const urgency = priority >= 85 ? "Critical" : priority >= 68 ? "High" : priority >= 45 ? "Medium" : "Low";
    const sentiment = priority >= 80 ? "Frustrated" : priority >= 55 ? "Concerned" : "Neutral";
    const impact = priority >= 85 ? "Ward-wide" : priority >= 60 ? "Localized" : "Individual";
    const eta = urgency === "Critical" ? "6–8 hrs" : urgency === "High" ? "24–48 hrs" : urgency === "Medium" ? "3–5 days" : "7+ days";

    state.result = {
      category: match.category, urgency, priority, sentiment, impact,
      dept: match.dept, action: match.action, eta,
      language: opts.language, translated: opts.translated, original: opts.original,
      summary: opts.summary || `Classified as a ${urgency.toLowerCase()}-urgency ${match.category.toLowerCase()} issue in ${form.area || "the reported area"}${form.ward ? `, ward ${form.ward}` : ""}. Citizen tone reads as ${sentiment.toLowerCase()}, with ${impact.toLowerCase()} impact expected. Routed to ${match.dept} with a target response window of ${eta}.`,
    };
    renderResult();

    const newId = opts.forceId || `CP-${3000 + Math.floor(Math.random() * 900)}`;
    const newComplaint = {
      id: newId, title: form.description, ward: form.ward || "—",
      area: form.area || "Unspecified area", category: match.category, priority, urgency,
      status: "Pending", dept: match.dept, action: match.action, eta, time: "Just now",
      citizenName: form.name || "Anonymous Citizen", phone: form.phone || ADMIN_PHONE,
      stageIndex: 0, adminNote: "", assignedDept: match.dept,
      photo: opts.photo || null, language: opts.language || "English",
      originalText: opts.original || form.description, translatedText: opts.translated || null,
    };
    admitNewComplaint(newComplaint);
    state.trackedId = newComplaint.id;
    renderTracker();
    return newComplaint;
  }

  function admitNewComplaint(c) {
    state.complaints.unshift(c);
    state.adminSms = buildAdminMessage(c);
    logEvent(c.id, "submitted");
    if (c.photo) logEvent(c.id, "photo_attached");
    showToast(c);
    renderDashboard();
    if (isAdmin()) { renderAdminQueue(); renderSms(); }
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, 9000);
  }

  function renderResult() {
    const wrap = $("#analysis-result");
    const r = state.result;
    if (!r) {
      wrap.innerHTML = `<div class="result-empty"><i class="fa-solid fa-gauge-high"></i><p>Submit a complaint above — the AI analysis result will appear here in real time.</p></div>`;
      return;
    }
    const uStyle = URGENCY_STYLE[r.urgency];
    const langRow = r.language && r.language !== "English"
      ? `<div class="detail"><div class="detail-ic"><i class="fa-solid fa-language"></i></div><div><div class="detail-lbl">Detected language</div><div class="detail-val">${esc(r.language)} → English</div></div></div>` : "";
    wrap.innerHTML = `<div class="result-card">
      <div class="result-bar" style="background:linear-gradient(90deg,${C.blue},${uStyle.fg})"></div>
      <div class="result-head">
        <div class="eyebrow eyebrow-blue"><span></span>AI Analysis Result</div>
        ${badge(r.urgency + " urgency", uStyle)}
      </div>
      <div class="result-body">
        <div class="result-radar">${radar(r.priority, r.urgency, 104)}<div class="radar-lbl">Priority score</div></div>
        <div class="result-details">
          ${detail(catIcon(r.category), "Detected category", r.category)}
          ${detail("fa-building", "Suggested department", r.dept)}
          ${detail("fa-wave-square", "Citizen sentiment", r.sentiment)}
          ${detail("fa-arrow-trend-up", "Impact level", r.impact)}
          ${detail("fa-clock", "Estimated response time", r.eta)}
          ${detail("fa-arrow-right", "Suggested action", r.action)}
          ${langRow}
        </div>
      </div>
      <div class="result-summary"><div class="rs-lbl">AI summary</div><p>${esc(r.summary)}</p></div>
      <div class="result-alert"><i class="fa-brands fa-whatsapp"></i> A "New Critical Complaint" alert has been sent to the Admin Console for this submission.</div>
    </div>`;
  }
  function detail(icon, lbl, val) {
    return `<div class="detail"><div class="detail-ic"><i class="fa-solid ${icon}"></i></div><div><div class="detail-lbl">${esc(lbl)}</div><div class="detail-val">${esc(val)}</div></div></div>`;
  }

  /* -------------------------------------------------- desc mic (Web Speech) */
  const descVoice = makeVoiceController({
    getBase: () => { const v = $("#f-desc").value.trim(); return v ? v + " " : ""; },
    onText: (t) => { $("#f-desc").value = t; },
    onStart: () => { $("#desc-mic").classList.add("listening"); showDescStatus("Listening... tap the mic again to stop.", false); },
onStop: () => { $("#desc-mic").classList.remove("listening"); $("#desc-voice-status").hidden = true; },

    // onStart: () => { $("#desc-mic").classList.add("listening"); $("#vv-mic").classList.add("listening"); $("#vv-bars").classList.add("listening"); $("#vv-title").textContent = "Listening..."; showDescStatus("Listening... tap the mic again to stop.", false); },
    // onStop: () => { $("#desc-mic").classList.remove("listening"); $("#vv-mic").classList.remove("listening"); $("#vv-bars").classList.remove("listening"); $("#vv-title").textContent = "Voice intake"; $("#desc-voice-status").hidden = true; },
    onError: (msg) => showDescStatus(msg, false),
    onUnsupported: () => showDescStatus("Voice input isn't supported in this browser — try Chrome or Edge, or type your complaint.", true),
  });
  function showDescStatus(msg, info) { const s = $("#desc-voice-status"); s.hidden = false; s.className = "voice-status" + (info ? " info" : ""); s.innerHTML = info ? esc(msg) : `<span class="ping"><span class="ping-dot" style="background:${C.red}"></span><span class="ping-core" style="background:${C.red}"></span></span>${esc(msg)}`; }
  $("#desc-mic").addEventListener("click", () => descVoice.toggle());
  // $("#vv-mic").addEventListener("click", () => descVoice.toggle());
  $("#analyze-btn").addEventListener("click", () => { descVoice.stop(); const f = getForm(); if (!f.description.trim()) { showDescStatus("Please describe the issue first (type or use the mic).", true); return; } analyzeForm(f); setTimeout(() => scrollTo("intake"), 50); });

  /* ============================================================ TRACKER */
  function renderTracker() {
    const c = state.complaints.find((x) => x.id === state.trackedId) || state.complaints[0];
    const cur = TRACKER_STAGES[c.stageIndex];
    const panel = $("#tracker-panel");
    panel.innerHTML = `<div class="tracker-grid">
      <div class="panel tracker-main">
        <div class="tracker-hd">
          <div>
            <div class="mini-lbl">Complaint ID</div>
            <div class="t-id">${esc(c.id)}</div>
            <div class="t-title">${esc(c.title)}</div>
            ${c.language && c.language !== "English" ? `<div class="va-lang-chip" style="margin-top:8px"><i class="fa-solid fa-language"></i> Filed in ${esc(c.language)} · auto-translated</div>` : ""}
          </div>
          <div class="t-badges">
            ${badge("Current: " + cur.label, { fg: C.blueDeep, bg: C.blueFaint })}
            ${badge(c.urgency + " priority", URGENCY_STYLE[c.urgency])}
          </div>
        </div>
        ${trackerStagesDesktop(c.stageIndex)}
        ${trackerStagesMobile(c.stageIndex)}
        <div class="tracker-details">
          ${tdetail("fa-location-dot", "Ward & location", `${c.area}, Ward ${c.ward}`)}
          ${tdetail("fa-building", "Assigned department", c.assignedDept)}
          ${tdetail("fa-clock", "Estimated resolution", c.eta)}
          ${tdetail("fa-clock", "Last updated", c.time)}
        </div>
        <div class="tracker-score">${radar(c.priority, c.urgency, 72)}
          <div><div class="detail-lbl">AI priority score</div>
          <div class="section-desc" style="margin-top:4px;max-width:24rem">Scored ${c.priority}/100 based on urgency signals, ward density, and issue category.</div></div>
        </div>
        ${c.photo ? `<div class="tracker-note"><div class="mini-lbl">Attached photo</div><img src="${c.photo}" alt="Complaint photo" style="margin-top:8px;max-width:220px;border-radius:12px;border:1px solid ${C.line}"/></div>` : ""}
        ${c.adminNote ? `<div class="tracker-note"><div class="mini-lbl">Latest admin note</div><p>${esc(c.adminNote)}</p></div>` : ""}
        <div class="tracker-confirm">
          <span style="font-size:12px;color:${C.navyFaint}">${c.stageIndex >= 4 ? "Confirm this issue is fixed:" : "Available once marked resolved:"}</span>
          <button class="cbtn" style="background:${C.greenFaint};color:${C.green};opacity:${c.stageIndex < 4 ? .55 : 1};cursor:${c.stageIndex < 4 ? "not-allowed" : "pointer"}" ${c.stageIndex < 4 ? "disabled" : ""}><i class="fa-solid fa-thumbs-up"></i> Confirm Resolved</button>
          <button class="cbtn" style="background:${C.redFaint};color:${C.red};opacity:${c.stageIndex < 4 ? .55 : 1};cursor:${c.stageIndex < 4 ? "not-allowed" : "pointer"}" ${c.stageIndex < 4 ? "disabled" : ""}><i class="fa-solid fa-thumbs-down"></i> Still Not Fixed</button>
          <span style="font-size:11px;color:${C.navyFaint}">(demo only)</span>
        </div>
      </div>
      <aside class="tracker-side">
        <div class="panel side-block">
          <div class="side-label"><i class="fa-solid fa-truck" style="color:${C.blue}"></i> What happens next?</div>
          ${CP.NEXT_STEPS.map((s) => `<div class="next-step"><div class="next-step-ic"><i class="fa-solid ${s.icon}"></i></div><span>${esc(s.text)}</span></div>`).join("")}
        </div>
        <div class="info-note"><i class="fa-solid fa-circle-info"></i><div><strong>Why tracking matters</strong><p>Transparent complaint tracking builds citizen trust by showing exactly where an issue stands, which department owns it, and when action is expected.</p></div></div>
      </aside>
    </div>`;
  }
  function tdetail(icon, lbl, val) { return `<div class="tdetail"><div class="tdetail-ic"><i class="fa-solid ${icon}"></i></div><div style="min-width:0"><div class="tdetail-lbl">${esc(lbl)}</div><div class="tdetail-val" title="${esc(val)}">${esc(val)}</div></div></div>`; }
  function stageStatus(i, cur) { return i < cur ? "done" : i === cur ? "current" : "pending"; }
  function marker(status) {
    if (status === "done") return `<div class="stage-marker done"><i class="fa-solid fa-circle-check"></i></div>`;
    if (status === "current") return `<div class="stage-marker current-wrap"><div class="marker-pulse"></div><div class="stage-marker current" style="position:relative"><i class="fa-solid fa-wave-square"></i></div></div>`;
    return `<div class="stage-marker pending"><i class="fa-regular fa-circle-dot"></i></div>`;
  }
  function trackerStagesDesktop(cur) {
    return `<div class="stages-desktop" style="grid-template-columns:repeat(${TRACKER_STAGES.length},1fr)">${TRACKER_STAGES.map((s, i) => {
      const st = stageStatus(i, cur);
      return `<div class="stage-col">
        ${i < TRACKER_STAGES.length - 1 ? `<div class="stage-line" style="background:${i < cur ? C.green : C.line}"></div>` : ""}
        <div class="stage-inner">${marker(st)}
          <div><div class="stage-lbl" style="color:${st === "pending" ? C.navyFaint : C.navy}">${esc(s.label)}</div>
          <div class="stage-desc">${esc(s.desc)}</div>
          <div class="stage-time" style="color:${st === "current" ? C.blue : C.navyFaint}">${esc(s.time)}</div></div>
        </div></div>`;
    }).join("")}</div>`;
  }
  function trackerStagesMobile(cur) {
    return `<div class="stages-mobile">${TRACKER_STAGES.map((s, i) => {
      const st = stageStatus(i, cur);
      return `<div class="stage-row">
        ${i < TRACKER_STAGES.length - 1 ? `<div class="v-line" style="background:${i < cur ? C.green : C.line}"></div>` : ""}
        ${marker(st)}
        <div class="stage-m-txt"><div class="stage-lbl" style="color:${st === "pending" ? C.navyFaint : C.navy}">${esc(s.label)}</div>
        <div class="stage-desc" style="margin:4px 0 0">${esc(s.desc)}</div>
        <div class="stage-time" style="color:${st === "current" ? C.blue : C.navyFaint};margin-top:6px">${esc(s.time)}</div></div>
      </div>`;
    }).join("")}</div>`;
  }
  $("#track-btn").addEventListener("click", () => {
    const q = $("#track-query").value.trim().toUpperCase();
    const nf = $("#track-notfound");
    if (q) {
      const m = state.complaints.find((c) => c.id.toUpperCase() === q);
      if (m) { state.trackedId = m.id; nf.hidden = true; }
      else { nf.hidden = false; nf.textContent = `No complaint found with that ID — showing ${state.trackedId} instead.`; }
    }
    renderTracker();
    $("#tracker-panel").scrollIntoView({ behavior: "smooth", block: "center" });
  });

  /* ========================================================== DASHBOARD */
  function initDashFilters() {
    const wrap = $("#dash-filters");
    wrap.innerHTML = `<i class="fa-solid fa-filter filter-icon"></i>`;
    ["All", "Critical", "High", "Pending", "Resolved"].forEach((f) => {
      const b = el("button", "filter-btn" + (state.dashFilter === f ? " active" : ""), f);
      b.addEventListener("click", () => { state.dashFilter = f; initDashFilters(); renderDashboard(); });
      wrap.appendChild(b);
    });
  }
  function renderDashboard() {
    let list = [...state.complaints].sort((a, b) => b.priority - a.priority);
    const f = state.dashFilter;
    if (f === "Critical") list = list.filter((c) => c.urgency === "Critical");
    if (f === "High") list = list.filter((c) => c.urgency === "High");
    if (f === "Pending") list = list.filter((c) => c.status === "Pending");
    if (f === "Resolved") list = list.filter((c) => c.status === "Resolved");
    const table = $("#dash-table");
    const head = `<div class="table-head"><span>#</span><span>Issue</span><span>Ward</span><span>Category</span><span>Priority</span><span>Urgency</span><span>Status</span><span>Suggested action</span></div>`;
    const rows = list.map((c, i) => `<div class="table-row">
      <span class="tr-num">${String(i + 1).padStart(2, "0")}</span>
      <div class="tr-issue"><div class="tr-ic"><i class="fa-solid ${catIcon(c.category)}"></i></div>
        <div style="min-width:0"><div class="tr-title" title="${esc(c.title)}">${esc(c.title)}</div>
        <div class="tr-meta"><i class="fa-solid fa-location-dot"></i> ${esc(c.area)} · ${esc(c.time)}</div></div></div>
      <span class="tr-ward">Ward ${esc(c.ward)}</span>
      <span class="tr-cat">${esc(c.category)}</span>
      <div>${radar(c.priority, c.urgency, 40)}</div>
      <div>${badge(c.urgency, URGENCY_STYLE[c.urgency])}</div>
      <div>${badge(c.status, STATUS_STYLE[c.status])}</div>
      <span class="tr-action">${esc(c.action)}</span>
    </div>`).join("");
    table.innerHTML = head + (list.length ? rows : `<div class="table-empty">No complaints match this filter right now.</div>`);
  }

  /* ======================================================== ADMIN CONSOLE */
  function initAdminFilters() {
    const wrap = $("#admin-filters");
    if (!wrap) return;
    wrap.className = "filters admin-filters";
    wrap.innerHTML = `<i class="fa-solid fa-filter filter-icon"></i>`;
    ["Active", "Critical", "Resolved", "All"].forEach((f) => {
      const b = el("button", "filter-btn" + (state.adminFilter === f ? " active" : ""), f);
      b.addEventListener("click", () => { state.adminFilter = f; initAdminFilters(); renderAdminQueue(); });
      wrap.appendChild(b);
    });
  }
  function renderAdminQueue() {
    if (!isAdmin()) return; // guard: only render for admins
    let list = [...state.complaints].sort((a, b) => b.priority - a.priority);
    const f = state.adminFilter;
    if (f === "Active") list = list.filter((c) => c.stageIndex < 4);
    if (f === "Critical") list = list.filter((c) => c.urgency === "Critical");
    if (f === "Resolved") list = list.filter((c) => c.stageIndex >= 4);
    const q = $("#admin-queue");
    if (!q) return;
    q.innerHTML = "";
    if (!list.length) { q.innerHTML = `<div class="panel table-empty">No complaints in this queue right now.</div>`; return; }
    list.forEach((c) => q.appendChild(adminRow(c)));
  }
  function adminRow(c) {
    const expanded = state.expandedAdmin === c.id;
    const row = el("div", "admin-row" + (expanded ? " expanded" : ""));
    row.innerHTML = `
      <button class="admin-row-head">
        <div class="ar-ic"><i class="fa-solid ${catIcon(c.category)}"></i></div>
        <div class="ar-main">
          <div class="ar-idrow"><span class="ar-id">${esc(c.id)}</span>${badge(c.urgency, URGENCY_STYLE[c.urgency])}${badge(ADMIN_STATUS_OPTIONS[c.stageIndex], stageIndexToStatusStyle(c.stageIndex))}${c.language && c.language !== "English" ? badge(c.language, { fg: WA.greenDeep, bg: WA.greenFaint }) : ""}</div>
          <div class="ar-title">${esc(c.title)}</div>
        </div>
        <div class="ar-meta"><i class="fa-solid fa-users"></i> ${esc(c.citizenName)}</div>
        <div class="ar-meta"><i class="fa-solid fa-phone"></i> ${esc(c.phone)}</div>
        <div>${radar(c.priority, c.urgency, 44)}</div>
        <i class="fa-solid fa-chevron-right ar-chevron"></i>
      </button>`;
    row.querySelector(".admin-row-head").addEventListener("click", () => {
      state.expandedAdmin = expanded ? null : c.id; renderAdminQueue();
    });
    if (expanded) {
      const body = el("div", "admin-row-body");
      body.innerHTML = `
        <div class="ar-info">
          <div><i class="fa-solid fa-location-dot"></i> ${esc(c.area)}, Ward ${esc(c.ward)}</div>
          <div><i class="fa-solid fa-users"></i> ${esc(c.citizenName)}</div>
          <div><i class="fa-solid fa-phone"></i> ${esc(c.phone)}</div>
        </div>
        ${c.translatedText && c.language !== "English" ? `<div class="va-orig-block" style="margin-bottom:16px"><div class="ob-lbl">Original (${esc(c.language)})</div><div class="ob-text">${esc(c.originalText)}</div><div class="ob-lbl" style="margin-top:8px">English (auto-translated)</div><div class="ob-text">${esc(c.translatedText)}</div></div>` : ""}
        <div class="ar-form">
          <label class="field"><span>Assigned department</span><select class="ar-dept">${DEPARTMENTS.map((d) => `<option ${d === c.assignedDept ? "selected" : ""}>${esc(d)}</option>`).join("")}</select></label>
          <label class="field"><span>Update status</span><select class="ar-status">${ADMIN_STATUS_OPTIONS.map((s, i) => `<option value="${i}" ${i === c.stageIndex ? "selected" : ""}>${esc(s)}</option>`).join("")}</select></label>
          <label class="field"><span>Estimated resolution time</span><input class="ar-eta" value="${esc(c.eta || "")}" placeholder="e.g. 24-48 hours"/></label>
          <label class="field"><span>Admin note</span><input class="ar-note" value="${esc(c.adminNote || "")}" placeholder="Short field update..."/></label>
        </div>
        <div class="ar-actions">
          <button class="btn btn-blue ar-update"><i class="fa-solid fa-sliders"></i> Update Status</button>
          <span class="ar-updated" hidden><i class="fa-solid fa-circle-check"></i> Status updated — citizen update ready to send</span>
        </div>
        <div class="wa-preview" hidden></div>`;
      row.appendChild(body);
      const upd = body.querySelector(".ar-update");
      upd.addEventListener("click", () => {
        const stageIndex = Number(body.querySelector(".ar-status").value);
        const updates = { assignedDept: body.querySelector(".ar-dept").value, stageIndex, adminNote: body.querySelector(".ar-note").value, eta: body.querySelector(".ar-eta").value };
        const msg = buildCitizenMessage(c, updates);
        applyAdminUpdate(c.id, updates);
        body.querySelector(".ar-updated").hidden = false;
        const prev = body.querySelector(".wa-preview");
        prev.hidden = false;
        prev.innerHTML = `<div class="wp-lbl"><i class="fa-brands fa-whatsapp"></i> Citizen WhatsApp update preview</div><p>${esc(msg)}</p><button class="btn btn-wa"><i class="fa-brands fa-whatsapp"></i> Send WhatsApp Update to Citizen</button>`;
        prev.querySelector("button").addEventListener("click", () => { openWhatsApp(c.phone, msg); logEvent(c.id, "message_sent"); });
      });
    }
    return row;
  }
  function applyAdminUpdate(id, updates) {
    const c = state.complaints.find((x) => x.id === id); if (!c) return;
    Object.assign(c, updates, { status: statusFromStage(updates.stageIndex) });
    state.citizenSms = buildCitizenMessage(c, updates);
    logEvent(id, "status_updated"); logEvent(id, "citizen_update_prepared");
    renderSms(); renderDashboard();
    if (state.trackedId === id) renderTracker();
  }

  function renderSms() {
    const a = $("#sms-admin"), b = $("#sms-citizen");
    if (!a || !b) return;
    a.innerHTML = smsBubble("fa-bell", "Admin alert (latest)", "CivicPulse Bot", state.adminSms, C.amber);
    b.innerHTML = smsBubble("fa-comment", "Citizen update (latest)", "CivicPulse Bot", state.citizenSms, C.blueDeep);
  }
  function smsBubble(icon, title, sender, msg, accent) {
    return `<div class="sms-bubble"><div class="sms-hd"><i class="fa-solid ${icon}" style="color:${accent}"></i> ${esc(title)}</div>
      <div class="sms-body"><div class="sms-top"><span class="sms-sender">${esc(sender)}</span><span class="sms-time">now</span></div>
      <p class="sms-msg">${esc(msg)}</p></div></div>`;
  }
  function renderCommLog() {
    const wrap = $("#comm-log");
    if (!wrap) return;
    if (!state.commLog.length) { wrap.innerHTML = `<div class="comm-empty">No activity yet. Submit a complaint or update a status to see the log fill in.</div>`; return; }
    wrap.innerHTML = `<div class="comm-feed">${state.commLog.map((e) => {
      const m = LOG_TYPES[e.type]; if (!m) return "";
      return `<div class="comm-entry"><div class="comm-ic" style="border:1.5px solid ${m.color};color:${m.color}"><i class="fa-solid ${m.icon}"></i></div>
        <div style="min-width:0"><div class="comm-lbl">${esc(m.label)}</div><div class="comm-sub">${esc(e.complaintId)} · ${esc(e.timeLabel)}</div></div></div>`;
    }).join("")}</div>`;
  }
  // Simulate button lives inside admin content, wired after DOM ready
  function wireSimulate() {
    const btn = $("#simulate-btn");
    if (!btn) return;
    btn.addEventListener("click", () => {
      const base = SIMULATED_INCOMING[simIndex % SIMULATED_INCOMING.length]; simIndex++;
      const c = {
        id: `CP-${2300 + Math.floor(Math.random() * 600)}`, title: base.title, ward: base.ward, area: base.area,
        category: base.category, priority: base.priority, urgency: base.urgency, status: "Pending",
        dept: base.assignedDept, action: "Awaiting admin triage", eta: "Pending", time: "Just now",
        citizenName: base.citizenName, phone: base.phone, stageIndex: 0, adminNote: "", assignedDept: base.assignedDept,
        language: "English", originalText: base.title, translatedText: null, photo: null,
      };
      admitNewComplaint(c);
      setTimeout(() => scrollTo("admin"), 50);
    });
  }

  /* ============================================================ TOAST */
  function showToast(alert) {
    const root = $("#toast-root");
    const style = URGENCY_STYLE[alert.urgency] || URGENCY_STYLE.High;
    root.innerHTML = `<div class="toast" style="border-left:4px solid ${style.fg}">
      <div class="toast-hd"><div class="th-title"><i class="fa-solid fa-triangle-exclamation" style="color:${style.fg}"></i> New ${esc(alert.urgency)} Complaint Received</div>
      <button class="toast-close"><i class="fa-solid fa-xmark"></i></button></div>
      <div class="toast-body">
        <div><span class="tk">Complaint ID: </span><b class="mono">${esc(alert.id)}</b></div>
        <div><span class="tk">Citizen: </span>${esc(alert.citizenName)}</div>
        <div><i class="fa-solid fa-phone" style="color:${C.navyFaint}"></i> ${esc(alert.phone)}</div>
        <div><span class="tk">Location: </span>${esc(alert.area)}, Ward ${esc(alert.ward)}</div>
        <div><span class="tk">Issue: </span>${esc(alert.title)}</div>
        <div><span class="tk">AI category: </span>${esc(alert.category)}${alert.language && alert.language !== "English" ? ` · <span class="tk">Language:</span> ${esc(alert.language)}` : ""}</div>
        <div><span class="tk">Suggested dept: </span>${esc(alert.dept)}</div>
        <div><span class="tk">Priority: </span><b>${alert.priority}/100</b></div>
      </div>
      <div class="toast-wa"><button class="btn btn-wa full"><i class="fa-brands fa-whatsapp"></i> Send WhatsApp Alert to Admin</button></div>
    </div>`;
    root.querySelector(".toast-close").addEventListener("click", hideToast);
    root.querySelector(".btn-wa").addEventListener("click", () => {
      openWhatsApp(ADMIN_PHONE, buildAdminMessage(alert));
      logEvent(alert.id, "whatsapp_admin_prepared"); logEvent(alert.id, "message_sent");
    });
  }
  function hideToast() { $("#toast-root").innerHTML = ""; }

  /* ============================================================ WARDS */
  function renderWards() {
    const max = Math.max(...CP.WARD_STATS.map((w) => w.count));
    $("#ward-bars").innerHTML = CP.WARD_STATS.map((w) => `<div class="ward-bar-row">
      <span class="ward-bar-lbl">Ward ${w.ward}</span>
      <div class="ward-bar-track"><div class="ward-bar-fill" style="width:${(w.count / max) * 100}%"><span>${w.count}</span></div></div>
      <span class="ward-bar-top">${esc(w.top)}</span></div>`).join("");
    $("#cat-bar").innerHTML = CP.CATEGORY_DIST.map((c) => `<div style="width:${c.pct}%;background:${c.color}" title="${esc(c.name)} ${c.pct}%"></div>`).join("");
    $("#cat-legend").innerHTML = CP.CATEGORY_DIST.map((c) => `<div class="cat-leg"><span class="dot" style="background:${c.color}"></span>${esc(c.name)} <span class="pct">${c.pct}%</span></div>`).join("");
    $("#ward-recs").innerHTML = CP.RECOMMENDATIONS.map((r) => `<div class="rec-card"><div class="rec-ic"><i class="fa-solid ${r.icon}"></i></div>
      <div><div class="rec-tag">AI Recommendation · ${esc(r.tag)}</div><p>${esc(r.text)}</p></div></div>`).join("");
  }

  /* ============================================================ MAP */
  /* ============================================================ REAL MAP (Leaflet) */
let leafletMap = null;
let markerLayer = null;

function initLeafletMap() {
  if (leafletMap) return;
  // Indore, India — city center
  leafletMap = L.map("leaflet-map", {
    center: [22.7196, 75.8577],
    zoom: 12,
    zoomControl: true,
    scrollWheelZoom: false, // avoid hijacking page scroll
    attributionControl: true,
  });

  // Use CartoDB Positron — clean, light basemap that matches the UI
  L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors © <a href="https://carto.com/attributions">CARTO</a>',
    subdomains: "abcd",
    maxZoom: 19,
  }).addTo(leafletMap);

  markerLayer = L.layerGroup().addTo(leafletMap);

  // Re-enable scroll-zoom once user clicks into the map
  leafletMap.on("click", () => leafletMap.scrollWheelZoom.enable());
  leafletMap.on("mouseout", () => leafletMap.scrollWheelZoom.disable());
}

function renderMap() {
  initLeafletMap();
  const visible = CP.MAP_HOTSPOTS.filter((h) => matchesMapFilter(h, state.mapFilter));
  markerLayer.clearLayers();

  const bounds = [];
  visible.forEach((h) => {
    if (h.lat == null || h.lng == null) return;
    const style = MAP_MARKER[h.urgency];
    const size = 34 + Math.min(h.count, 14) * 2.4;
    const glow = size * 2.1;
    const isCritical = h.urgency === "Critical";

    const html = `
      <div class="cp-marker">
        ${isCritical ? `<div class="cpm-pulse" style="width:${size}px;height:${size}px;background:${style.glow};border:2px solid ${style.fg}"></div>` : ""}
        <div class="cpm-core" style="width:${size}px;height:${size}px;background:${style.fg};font-size:${size * 0.36}px">${h.count}</div>
      </div>`;

    const icon = L.divIcon({
      html,
      className: "cp-marker-wrap",
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2],
      popupAnchor: [0, -size / 2],
    });

    const marker = L.marker([h.lat, h.lng], { icon }).addTo(markerLayer);
    marker.bindPopup(popupHtml(h, style), { closeButton: true, maxWidth: 280 });

    if (state.mapPinned === h.id) marker.openPopup();
    marker.on("click", () => { state.mapPinned = h.id; });

    bounds.push([h.lat, h.lng]);
  });

  if (bounds.length && state.mapFilter !== "All Issues") {
    leafletMap.fitBounds(bounds, { padding: [50, 50], maxZoom: 14 });
  }

  // Legend
  $("#map-legend").innerHTML = [
    ["Critical", MAP_MARKER.Critical.fg],
    ["High", MAP_MARKER.High.fg],
    ["Medium", MAP_MARKER.Medium.fg],
    ["Resolved", MAP_MARKER.Resolved.fg],
  ].map(([l, c]) => `<div class="map-leg"><span class="dot" style="background:${c}"></span>${l}</div>`).join("");

  renderMapInsights();
}

function popupHtml(h, style) {
  return `<div class="map-popup">
    <div class="mp-top">
      <div>
        <div class="mp-area">${esc(h.area)}</div>
        <div class="mp-sub">Ward ${h.ward} · ${esc(h.category)}</div>
      </div>
    </div>
    <div class="mp-badges">
      <span class="mp-urg" style="color:${style.fg};background:${style.fg}1a">${esc(h.urgency)}</span>
      <span class="mp-count">${h.count} complaints</span>
    </div>
    <div class="mp-desc">${esc(h.action)}</div>
    <div class="mp-dept">Assigned: <b>${esc(h.dept)}</b></div>
  </div>`;
}

function matchesMapFilter(h, f) {
  switch (f) {
    case "All Issues": return true;
    case "Critical": return h.urgency === "Critical";
    case "High": return h.urgency === "High";
    case "Water": return h.category === "Water Supply";
    case "Garbage": return h.category === "Sanitation";
    case "Drainage": return h.category === "Drainage";
    case "Resolved": return h.urgency === "Resolved";
    default: return true;
  }
}

function initMapFilters() {
  const wrap = $("#map-filters");
  wrap.innerHTML = `<i class="fa-solid fa-layer-group filter-icon"></i>`;
  CP.MAP_FILTERS.forEach((f) => {
    const b = el("button", "filter-btn" + (state.mapFilter === f ? " active" : ""), f);
    b.addEventListener("click", () => {
      state.mapFilter = f;
      state.mapPinned = null;
      initMapFilters();
      renderMap();
      // Reset view when going back to "All"
      if (f === "All Issues" && leafletMap) {
        leafletMap.setView([22.7196, 75.8577], 12);
      }
    });
    wrap.appendChild(b);
  });
}

function renderMapInsights() {
  const H = CP.MAP_HOTSPOTS;
  const top = [...H].sort((a, b) => b.count - a.count)[0];
  const highestRisk = [...H].filter((h) => h.urgency !== "Resolved").sort((a, b) => b.priority - a.priority)[0];
  const totals = {}; H.forEach((h) => { totals[h.category] = (totals[h.category] || 0) + h.count; });
  const topCat = Object.entries(totals).sort((a, b) => b[1] - a[1])[0];
  const resolved = H.find((h) => h.urgency === "Resolved");
  const row = (l, v, s, last) => `<div class="insight-row"${last ? ' style="border-bottom:none"' : ""}><div class="insight-lbl">${esc(l)}</div><div class="insight-val">${esc(v)}</div><div class="insight-sub">${esc(s)}</div></div>`;
  $("#map-insights").innerHTML =
    row("Top hotspot", `${top.area}, Ward ${top.ward}`, `${top.count} complaints`)
    + row("Most repeated issue", topCat[0], `${topCat[1]} complaints citywide`)
    + row("Highest risk ward", `Ward ${highestRisk.ward}`, `Priority score ${highestRisk.priority}`)
    + row("Fastest resolving dept.", resolved.dept, `Closed ${resolved.area} in avg. 18 hrs`, true);
}
/* ============================================================ TIMELINE */
function renderTimeline() {
  $("#impact-timeline").innerHTML = `<div class="timeline-track"></div><div class="timeline-steps">${CP.TIMELINE.map((s, i) => {
    const last = i === CP.TIMELINE.length - 1;
    return `<div class="tl-step"><div class="tl-marker${last ? " last" : ""}"><i class="fa-solid ${s.icon}"></i></div>
      <div class="tl-txt"><div class="tl-lbl">${esc(s.label)}</div><div class="tl-desc">${esc(s.desc)}</div></div></div>`;
  }).join("")}</div>`;
}






  /* ============================================================ PITCH */
  // function renderPitch() {
  //   const items = [
  //     { label: "Problem", text: "Civic complaints are scattered across calls, forms and social media — with no way to know what's urgent.", color: C.red },
  //     { label: "Solution", text: "One AI pipeline that classifies, scores and routes every citizen voice to the right department, instantly.", color: C.blue },
  //     { label: "AI impact", text: "Cuts triage time from days to seconds, understands Hindi, English & Hinglish, and surfaces ward-level patterns no manual review could catch.", color: C.green },
  //     { label: "Why it matters for India", text: "Millions of civic grievances go unheard every year — CivicPulse AI gives every voice a measurable priority.", color: C.amber },
  //   ];
  //   $("#pitch-grid").innerHTML = items.map((it) => `<div class="pitch-item"><div class="pitch-item-hd"><span class="dot" style="background:${it.color}"></span><span>${esc(it.label)}</span></div><p>${esc(it.text)}</p></div>`).join("");
  // }

  /* ====================================================================== */
  /*  WEB SPEECH CONTROLLER (shared by inline mic + voice assistant)        */
  /* ====================================================================== */
  function makeVoiceController(cb) {
    let recognition = null, listening = false, manualStop = false, starting = false, base = "";
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const secure = typeof window.isSecureContext !== "boolean" || window.isSecureContext;

    function supported() { return !!SR; }
    function start() {
      recognition = new SR();
      recognition.lang = "hi-IN";
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.onresult = (ev) => {
        let t = "";
        for (let i = 0; i < ev.results.length; i++) t += ev.results[i][0].transcript;
        cb.onText(base + t);
      };
      recognition.onerror = (ev) => {
        if (ev.error === "not-allowed" || ev.error === "service-not-allowed") { manualStop = true; cb.onError && cb.onError("Microphone access was blocked. Allow mic permissions in your browser and try again."); }
        else if (ev.error === "no-speech" || ev.error === "aborted") { /* ignore */ }
        else cb.onError && cb.onError(`Voice input hit a snag (${ev.error}). Please try again.`);
      };
      recognition.onend = () => {
        if (!manualStop) { try { recognition.start(); return; } catch (e) {} }
        listening = false; starting = false; cb.onStop && cb.onStop();
      };
      recognition.start(); listening = true; starting = false;
      cb.onStart && cb.onStart();
    }
    async function toggle() {
      if (!SR) { cb.onUnsupported && cb.onUnsupported(); return; }
      if (!secure) { cb.onError && cb.onError("Voice input needs HTTPS (or localhost). Publish the site or run it over https://."); return; }
      if (listening) { manualStop = true; recognition && recognition.stop(); return; }
      if (starting) return;
      starting = true; manualStop = false;
      base = cb.getBase ? cb.getBase() : "";
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        try { const s = await navigator.mediaDevices.getUserMedia({ audio: true }); s.getTracks().forEach((t) => t.stop()); }
        catch (e) { starting = false; cb.onError && cb.onError("Microphone access was denied or unavailable. Check permissions and try again."); return; }
      }
      start();
    }
    function stop() { manualStop = true; if (recognition) recognition.stop(); }
    function isListening() { return listening; }
    return { toggle, stop, supported, isListening };
  }
  CP.makeVoiceController = makeVoiceController;

  /* ====================================================================== */
  /*  VOICE ASSISTANT MODAL                                                 */
  /* ====================================================================== */
  const VA = (function () {
    let root, transcript = "", analysis = null, photoData = null, voice = null, stage = "listen";

    function open() {
      transcript = ""; analysis = null; photoData = null; stage = "listen";
      root = $("#voice-modal-root");
      root.innerHTML = template();
      bind();
      renderStage();
      setTimeout(() => { if (voice && voice.supported()) toggleMic(); else showListenError("Voice input isn't supported here — try Chrome/Edge, or use the manual form."); }, 400);
    }
    function close() {
      if (voice) voice.stop();
      root.innerHTML = "";
    }

    function template() {
      return `<div class="va-overlay" id="va-overlay">
        <div class="va-modal" role="dialog" aria-modal="true" aria-label="Voice complaint assistant">
          <div class="va-header">
            <div class="va-title"><span class="va-badge"><i class="fa-solid fa-microphone-lines"></i></span> Voice Assistant</div>
            <button class="va-close" id="va-close"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="va-body">
            <div class="va-steps">
              <div class="va-step" data-step="listen"></div>
              <div class="va-step" data-step="process"></div>
              <div class="va-step" data-step="review"></div>
              <div class="va-step" data-step="photo"></div>
              <div class="va-step" data-step="done"></div>
            </div>
            <div id="va-stage-content"></div>
          </div>
        </div>
      </div>`;
    }

    function bind() {
      $("#va-close").addEventListener("click", close);
      $("#va-overlay").addEventListener("click", (e) => { if (e.target.id === "va-overlay") close(); });
      voice = makeVoiceController({
        getBase: () => (transcript ? transcript + " " : ""),
        onText: (t) => { transcript = t; updateTranscript(); },
        onStart: () => { const m = $("#va-mic"); if (m) m.classList.add("listening"); updateListenUI(true); },
        onStop: () => { const m = $("#va-mic"); if (m) m.classList.remove("listening"); updateListenUI(false); },
        onError: (msg) => showListenError(msg),
        onUnsupported: () => showListenError("Voice input isn't supported in this browser — try Chrome or Edge."),
      });
    }

    function setSteps() {
      const order = ["listen", "process", "review", "photo", "done"];
      const idx = order.indexOf(stage);
      document.querySelectorAll(".va-step").forEach((s) => {
        const i = order.indexOf(s.dataset.step);
        s.classList.toggle("active", i === idx);
        s.classList.toggle("done", i < idx);
      });
    }

    function renderStage() {
      setSteps();
      const c = $("#va-stage-content");
      if (stage === "listen") c.innerHTML = listenStage();
      else if (stage === "process") c.innerHTML = processStage();
      else if (stage === "review") c.innerHTML = reviewStage();
      else if (stage === "photo") c.innerHTML = photoStage();
      else if (stage === "done") c.innerHTML = doneStage();
      wireStage();
    }

    function listenStage() {
      return `<div class="va-stage active">
        <div class="va-mic-big" id="va-mic"><i class="fa-solid fa-microphone"></i></div>
        <div class="va-stage-title" id="va-listen-title">Speak your complaint</div>
        <div class="va-stage-sub">Describe your issue naturally in <strong>Hindi, English or Hinglish</strong>. The AI auto-detects the language — you don't need to fill any form.</div>
        <div class="va-transcript empty" id="va-transcript">Your words will appear here…</div>
        <div id="va-lang"></div>
        <div class="va-error" id="va-error" style="display:none"></div>
        <div class="va-actions">
          <button class="btn btn-ghost" id="va-retry" style="background:var(--bgAlt);color:var(--navySoft);border:1px solid var(--line)"><i class="fa-solid fa-rotate-left"></i> Clear</button>
          <button class="btn btn-blue" id="va-process-btn"><i class="fa-solid fa-wand-magic-sparkles"></i> Process &amp; Auto-fill</button>
        </div>
        <div class="va-hint">Try: <code>पिछले 5 दिनों से पानी नहीं आ रहा</code> · <code>Streetlight kharab hai ward 12 mein</code></div>
      </div>`;
    }
    function wireStage() {
      if (stage === "listen") {
        $("#va-mic").addEventListener("click", toggleMic);
        $("#va-retry").addEventListener("click", () => { transcript = ""; updateTranscript(); if (voice.isListening()) voice.stop(); });
        $("#va-process-btn").addEventListener("click", () => {
          if (!transcript.trim()) { showListenError("Please speak (or the mic couldn't hear you). Tap the mic and describe your issue."); return; }
          voice.stop(); goProcess();
        });
      } else if (stage === "review") {
        $("#va-back").addEventListener("click", () => { stage = "listen"; renderStage(); setTimeout(() => { if (voice.supported()) toggleMic(); }, 200); });
        $("#va-photo-next").addEventListener("click", () => { stage = "photo"; renderStage(); });
      } else if (stage === "photo") {
        const drop = $("#va-photo-drop"), input = $("#va-photo-input");
        drop.addEventListener("click", () => input.click());
        input.addEventListener("change", handlePhoto);
        $("#va-skip").addEventListener("click", submitComplaint);
        $("#va-submit").addEventListener("click", submitComplaint);
        const rm = $("#va-photo-remove"); if (rm) rm.addEventListener("click", (e) => { e.stopPropagation(); photoData = null; renderStage(); });
      } else if (stage === "done") {
        $("#va-track").addEventListener("click", () => { close(); scrollTo("tracker"); });
        $("#va-view-admin").addEventListener("click", () => { close(); if (isAdmin()) scrollTo("admin"); else scrollTo("tracker"); });
        $("#va-another").addEventListener("click", () => { open(); });
      }
    }
    function toggleMic() { voice.toggle(); }
    function updateListenUI(on) {
      const t = $("#va-listen-title"); if (!t) return;
      t.textContent = on ? "Listening… speak now" : "Speak your complaint";
    }
    function updateTranscript() {
      const box = $("#va-transcript"); if (!box) return;
      if (transcript.trim()) { box.textContent = transcript; box.classList.remove("empty"); }
      else { box.textContent = "Your words will appear here…"; box.classList.add("empty"); }
      const langWrap = $("#va-lang");
      if (langWrap && transcript.trim()) {
        const d = CP.NLP.detectLanguage(transcript);
        langWrap.innerHTML = `<div class="va-lang-chip"><i class="fa-solid fa-language"></i> Detected: ${d.lang}</div>`;
      } else if (langWrap) langWrap.innerHTML = "";
    }
    function showListenError(msg) { const e = $("#va-error"); if (e) { e.style.display = "block"; e.textContent = msg; } }

    function processStage() {
      return `<div class="va-stage active"><div class="va-processing">
        <div class="va-spinner"></div>
        <div class="va-stage-title">Processing with AI…</div>
        <div class="va-proc-steps" id="va-proc-steps">
          ${["Detecting language", "Translating to English", "Classifying issue &amp; scoring urgency", "Auto-filling the complaint form"].map((s, i) => `<div class="va-proc-step" data-i="${i}"><span class="ps-ic"><i class="fa-solid fa-circle-notch"></i></span> ${s}</div>`).join("")}
        </div>
      </div></div>`;
    }
    function goProcess() {
      stage = "process"; renderStage();
      analysis = CP.NLP.analyzeTranscript(transcript);
      const steps = document.querySelectorAll(".va-proc-step");
      let i = 0;
      const tick = () => {
        if (i < steps.length) {
          steps[i].classList.add("done");
          steps[i].querySelector(".ps-ic").innerHTML = `<i class="fa-solid fa-check"></i>`;
          i++; setTimeout(tick, 550);
        } else {
          setTimeout(() => { stage = "review"; renderStage(); }, 400);
        }
      };
      setTimeout(tick, 500);
    }

    function reviewStage() {
      const a = analysis, f = a.fields;
      const uStyle = URGENCY_STYLE[f.urgency];
      const showTranslation = a.detected.lang !== "English";
      return `<div class="va-stage active">
        <div class="va-stage-title" style="font-size:18px">AI understood &amp; auto-filled your report</div>
        <div class="va-stage-sub" style="margin-bottom:4px">Review the details below — everything was extracted automatically from your voice.</div>
        <div style="display:flex;justify-content:center;margin:16px 0">${radar(f.priority, f.urgency, 96)}</div>
        <div style="text-align:center;margin-bottom:8px">${badge(f.urgency + " urgency", uStyle)} <span class="va-lang-chip"><i class="fa-solid fa-language"></i> ${esc(a.detected.lang)}</span></div>
        <div class="va-review">
          <div class="va-rev-row"><span class="va-rev-k">Category</span><span class="va-rev-v">${esc(f.category)}</span></div>
          <div class="va-rev-row"><span class="va-rev-k">Department</span><span class="va-rev-v">${esc(f.dept)}</span></div>
          <div class="va-rev-row"><span class="va-rev-k">Area</span><span class="va-rev-v">${esc(f.area || "Not specified")}</span></div>
          <div class="va-rev-row"><span class="va-rev-k">Ward</span><span class="va-rev-v">${esc(f.ward || "Not specified")}</span></div>
          <div class="va-rev-row"><span class="va-rev-k">Priority</span><span class="va-rev-v">${f.priority}/100</span></div>
          <div class="va-rev-row"><span class="va-rev-k">Est. response</span><span class="va-rev-v">${esc(f.eta)}</span></div>
        </div>
        <div class="va-orig-block">
          <div class="ob-lbl">Your original words (${esc(a.detected.lang)}) — preserved for records</div>
          <div class="ob-text">"${esc(a.original)}"</div>
          ${showTranslation ? `<div class="ob-lbl" style="margin-top:12px"><i class="fa-solid fa-language"></i> Auto-translated to English</div><div class="ob-text">"${esc(a.english)}"</div>` : ""}
        </div>
        <div class="va-actions">
          <button class="btn" id="va-back" style="background:var(--bgAlt);color:var(--navySoft);border:1px solid var(--line)"><i class="fa-solid fa-microphone"></i> Speak Again</button>
          <button class="btn btn-blue" id="va-photo-next">Continue <i class="fa-solid fa-arrow-right"></i></button>
        </div>
      </div>`;
    }

    function photoStage() {
      return `<div class="va-stage active">
        <div class="va-stage-title" style="font-size:18px">Add a photo? <span style="color:var(--navyFaint);font-weight:500;font-size:14px">(optional)</span></div>
        <div class="va-stage-sub">A photo helps the department assess the issue faster. You can skip this step.</div>
        ${photoData
          ? `<div class="va-photo-preview"><img src="${photoData}" alt="Complaint photo"/><button class="va-photo-remove" id="va-photo-remove"><i class="fa-solid fa-xmark"></i></button></div>`
          : `<div class="va-photo-drop" id="va-photo-drop"><i class="fa-solid fa-camera"></i><div class="pd-title">Tap to add a photo</div><div class="pd-sub">Take a photo or choose from gallery · JPG/PNG</div></div>`}
        <input type="file" id="va-photo-input" accept="image/*" capture="environment" hidden />
        <div class="va-actions">
          <button class="btn" id="va-skip" style="background:var(--bgAlt);color:var(--navySoft);border:1px solid var(--line)">Skip &amp; File Complaint</button>
          <button class="btn btn-blue" id="va-submit"><i class="fa-solid fa-paper-plane"></i> File Complaint</button>
        </div>
      </div>`;
    }
    function handlePhoto(e) {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      if (file.size > 4 * 1024 * 1024) { alert("Please choose an image under 4 MB."); return; }
      const reader = new FileReader();
      reader.onload = () => { photoData = reader.result; renderStage(); };
      reader.readAsDataURL(file);
    }

    let filedId = null;
    function submitComplaint() {
      const a = analysis, f = a.fields;
      const newId = `CP-${3000 + Math.floor(Math.random() * 900)}`;
      filedId = newId;
      logEvent(newId, "voice_captured");
      if (a.detected.lang !== "English") logEvent(newId, "translated");
      logEvent(newId, "autofilled");

      const form = {
        name: "Voice Citizen", phone: ADMIN_PHONE, area: f.area, ward: f.ward,
        category: f.category,
        description: a.detected.lang === "English" ? a.original : a.english,
      };
      analyzeForm(form, {
        forceId: newId, priority: f.priority, language: a.detected.lang,
        original: a.original, translated: a.detected.lang === "English" ? null : a.english,
        summary: a.summary, photo: photoData,
      });
      stage = "done"; renderStage();
    }

    function doneStage() {
      return `<div class="va-stage active"><div class="va-done">
        <div class="va-done-check"><i class="fa-solid fa-check"></i></div>
        <div class="va-stage-title">Complaint filed automatically!</div>
        <div class="va-done-id">${esc(filedId)}</div>
        <div class="va-stage-sub" style="margin-top:12px">Your voice report was language-detected${analysis && analysis.detected.lang !== "English" ? ", translated" : ""}, classified, auto-filled and routed to <strong>${esc(analysis.fields.dept)}</strong>. The admin has been alerted and the tracking pipeline has started.</div>
        <div class="va-actions">
          <button class="btn btn-blue" id="va-track"><i class="fa-solid fa-location-crosshairs"></i> Track My Complaint</button>
          <button class="btn" id="va-view-admin" style="background:var(--bgAlt);color:var(--navySoft);border:1px solid var(--line)">${isAdmin() ? "View in Admin" : "View Tracker"}</button>
        </div>
        <div style="margin-top:16px"><button class="btn" id="va-another" style="background:none;color:var(--blue);font-size:13px"><i class="fa-solid fa-microphone"></i> File another voice report</button></div>
      </div></div>`;
    }

    return { open, close };
  })();

  // wire the Voice Assistant open buttons
  $("#open-voice-assistant").addEventListener("click", () => VA.open());
  $("#open-voice-nav").addEventListener("click", () => VA.open());
  $("#hero-voice-start").addEventListener("click", () => VA.open());
  $("#hero-voice-mic").addEventListener("click", () => VA.open());

  /* ====================================================== INITIAL RENDER */
  function init() {
    const bars = [6, 14, 22, 30, 18, 26, 12, 20, 28, 10, 16, 24, 8, 18, 14];
    $("#vv-bars").innerHTML = bars.map((h, i) => `<span style="height:${h * 1.6}px;animation-delay:${i * 70}ms"></span>`).join("");

    loadSession();
    wireNav();
    wireSimulate();

    initIntakeStatics();
    renderResult();
    renderTracker();
    initDashFilters(); renderDashboard();
    renderWards();
    initMapFilters(); renderMap();
    renderTimeline();

    // Apply role-based access LAST (renders admin widgets if admin)
    applyRoleAccess();
  }
  init();
})();