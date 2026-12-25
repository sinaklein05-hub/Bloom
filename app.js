(() => {
  const STORE = "bloom.v1";
  const COLORS = ["#ff7fb0", "#b9a0ff", "#ffb38a", "#86e3c3", "#8fd0ff", "#ffe08a"];
  const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const TOKENS = 3;
  const EMOJI = ["🌸", "🏸", "🛹", "📖", "🧘‍♀️", "🎨", "🚲", "🏃‍♀️", "💧", "🌙", "✍️", "🎧", "🥗", "🧴", "🌿", "💗"];
  const FIRST_EMOJI = { badminton: "🏸", skate: "🛹", read: "📖", meditate: "🧘‍♀️", paint: "🎨", move: "🚲" };
  const AREAS = ["Studies & Career", "Health & Sport", "Finances", "Personal, Travel & Hobbies"];
  const MOODS = [["e", "Energy", "#d95585"], ["f", "Focus", "#3f9bd6"], ["m", "Motivation", "#c98a2b"]];
  const $ = id => document.getElementById(id);
  const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const today = () => L.key(new Date());
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  function defaults() {
    const t = today();
    const h = (id, name, color, more) => ({ id, name, color, created: t, days: [], times: 1, every: 2, time: "", ...more });
    return { version: 1, rests: {}, checks: {}, reviews: {}, notes: {}, sessions: [], tasks: [], mood: {}, goals: [], timer: null, prefs: cleanPrefs(), habits: [
      h("badminton", "Badminton", COLORS[0], { type: "days", days: [1, 4], time: "19:30" }),
      h("skate", "Skateboarding", COLORS[1], { type: "week", times: 1 }),
      h("read", "Reading", COLORS[2], { type: "week", times: 2 }),
      h("meditate", "Meditation", COLORS[3], { type: "week", times: 2 }),
      h("paint", "Painting", COLORS[4], { type: "days", days: [6, 0] }),
      h("move", "Jog, walk or bike", COLORS[5], { type: "every", every: 2 })
    ] };
  }

  function photo(v) { return typeof v === "string" && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v) ? v : ""; }
  function cleanPrefs(p) {
    const n = (v, d, max) => (Number.isFinite(+v) && +v >= 1 ? Math.min(max, Math.round(+v)) : d);
    return { theme: p?.theme === "blush" ? "blush" : "night", cover: photo(p?.cover), len: n(p?.len, 30, 600), rest: n(p?.rest, 5, 60), subject: String(p?.subject || "").slice(0, 60), awake: !!p?.awake };
  }

  // Accept only data shaped like ours, so a wrong file can't break the app
  function clean(d) {
    const isDate = k => /^\d{4}-\d{2}-\d{2}$/.test(k);
    if (!d || d.version !== 1 || !Array.isArray(d.habits) || typeof d.checks !== "object" || !d.checks) return null;
    const dates = o => Object.fromEntries(Object.keys(o || {}).filter(isDate).map(k => [k, 1]));
    const habits = d.habits.filter(h => h && /^[\w-]+$/.test(h.id) && typeof h.name === "string").map(h => ({
      id: h.id, name: h.name.slice(0, 60), emoji: EMOJI.includes(h.emoji) ? h.emoji : FIRST_EMOJI[h.id] || "🌸", color: COLORS.includes(h.color) ? h.color : COLORS[0],
      type: ["daily", "days", "week", "month", "every"].includes(h.type) ? h.type : "daily",
      days: (Array.isArray(h.days) ? h.days : []).filter(n => Number.isInteger(n) && n >= 0 && n <= 6),
      times: Math.min(31, Math.max(1, h.times | 0)), every: Math.min(60, Math.max(2, h.every | 0)),
      time: /^\d{2}:\d{2}$/.test(h.time) ? h.time : "", created: isDate(h.created) ? h.created : today()
    }));
    const checks = Object.fromEntries(habits.map(h => [h.id, dates(d.checks[h.id])]));
    const sessions = (Array.isArray(d.sessions) ? d.sessions : []).filter(x => x && isDate(x.date) && x.mins > 0 && /^[\w-]+$/.test(x.id))
      .map(x => ({ id: x.id, date: x.date, subject: String(x.subject || "").slice(0, 60), mins: Math.min(600, Math.round(x.mins)) }));
    const t = d.timer;
    const timer = t && ["study", "break"].includes(t.mode) && t.total > 0 && t.total <= 36e6 && (t.endAt > 0 || t.left > 0)
      ? { mode: t.mode, subject: String(t.subject || "").slice(0, 60), total: +t.total, endAt: +t.endAt || 0, left: +t.left || 0 } : null;
    const list = a => (Array.isArray(a) ? a : []).filter(x => x && /^[\w-]+$/.test(x.id));
    const tasks = list(d.tasks).filter(x => isDate(x.date) && typeof x.text === "string")
      .map(x => ({ id: x.id, date: x.date, text: x.text.slice(0, 140), done: !!x.done }));
    const level = v => (v >= 1 && v <= 10 ? Math.round(v) : 0);
    const mood = Object.fromEntries(Object.entries(d.mood || {}).filter(([k, v]) => isDate(k) && v)
      .map(([k, v]) => [k, { e: level(v.e), f: level(v.f), m: level(v.m) }]));
    const pc = v => Math.min(100, Math.max(0, Math.round(+v) || 0));
    const goals = list(d.goals).filter(x => typeof x.title === "string").map(x => ({
      id: x.id, title: x.title.slice(0, 100), area: AREAS.includes(x.area) ? x.area : AREAS[0], pct: pc(x.pct), start: pc(x.start),
      deadline: isDate(x.deadline) ? x.deadline : "", pinned: !!x.pinned, photo: photo(x.photo),
      log: Object.fromEntries(Object.entries(x.log || {}).filter(([k]) => isDate(k)).map(([k, v]) => [k, pc(v)])) }));
    const notes = Object.fromEntries(Object.entries(d.notes || {}).filter(([k, v]) => isDate(k) && typeof v === "string" && v).map(([k, v]) => [k, v.slice(0, 280)]));
    const words = (a, max) => (Array.isArray(a) ? a : []).filter(x => typeof x === "string").slice(0, max).map(x => x.slice(0, 60));
    const reviews = Object.fromEntries(Object.entries(d.reviews || {}).filter(([k, v]) => isDate(k) && v)
      .map(([k, v]) => [k, { feel: v.feel >= 1 && v.feel <= 5 ? Math.round(v.feel) : 0, good: words(v.good, 10), focus: words(v.focus, 10), note: String(v.note || "").slice(0, 200) }]));
    return { version: 1, reviews, notes, tasks, mood, goals, habits, checks, rests: dates(d.rests), sessions, timer, prefs: cleanPrefs(d.prefs) };
  }

  let state, memoryOnly = false;
  try {
    const raw = localStorage.getItem(STORE);
    state = raw ? clean(JSON.parse(raw)) : clean(defaults());
    if (!state) { localStorage.setItem(STORE + ".broken", raw); state = clean(defaults()); }
  } catch (e) { state = clean(defaults()); memoryOnly = true; }

  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(state)); memoryOnly = false; }
    catch (e) { memoryOnly = true; toast("Couldn't save on this device. Export a backup now."); }
  }

  let toastTimer;
  function toast(msg) {
    $("toast").textContent = msg; $("toast").hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => ($("toast").hidden = true), 3500);
  }

  const ICON = {
    today: '<circle cx="12" cy="12" r="3"/><path d="M12 9c-4-8 4-8 0 0M15 12c8-4 8 4 0 0M12 15c4 8-4 8 0 0M9 12c-8 4-8-4 0 0"/>',
    habits: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 15l2 2 4-4"/>',
    tasks: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
    goals: '<path d="M6 21V4h11l-2 4 2 4H6"/>',
    insights: '<path d="M4 19l5-6 4 3 7-9"/>',
    study: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
    gear: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>'
  };
  const svg = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
  const ART = '<svg class="art" viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#6d4a8f"/><stop offset=".55" stop-color="#e88fb0"/><stop offset="1" stop-color="#ffc9a3"/></linearGradient></defs><rect width="400" height="220" fill="url(#sky)"/><circle cx="285" cy="95" r="38" fill="#fff0c9"/><path d="M0 160Q90 110 190 160T400 145V220H0Z" fill="#a9689a"/><path d="M0 190Q120 145 240 188T400 178V220H0Z" fill="#5b3466"/><g transform="translate(48 178)"><ellipse cy="-19" rx="13" ry="19" fill="#ff9fc4" transform="rotate(0)"/><ellipse cy="-19" rx="13" ry="19" fill="#ff9fc4" transform="rotate(60)"/><ellipse cy="-19" rx="13" ry="19" fill="#ff9fc4" transform="rotate(120)"/><ellipse cy="-19" rx="13" ry="19" fill="#ff9fc4" transform="rotate(180)"/><ellipse cy="-19" rx="13" ry="19" fill="#ff9fc4" transform="rotate(240)"/><ellipse cy="-19" rx="13" ry="19" fill="#ff9fc4" transform="rotate(300)"/><circle r="9" fill="#ffe08a"/></g><g transform="translate(104 202)"><ellipse cy="-14" rx="9" ry="14" fill="#fff0f6" transform="rotate(0)"/><ellipse cy="-14" rx="9" ry="14" fill="#fff0f6" transform="rotate(60)"/><ellipse cy="-14" rx="9" ry="14" fill="#fff0f6" transform="rotate(120)"/><ellipse cy="-14" rx="9" ry="14" fill="#fff0f6" transform="rotate(180)"/><ellipse cy="-14" rx="9" ry="14" fill="#fff0f6" transform="rotate(240)"/><ellipse cy="-14" rx="9" ry="14" fill="#fff0f6" transform="rotate(300)"/><circle r="7" fill="#ffb38a"/></g><g transform="translate(350 188)"><ellipse cy="-21" rx="14" ry="21" fill="#c9b4ff" transform="rotate(0)"/><ellipse cy="-21" rx="14" ry="21" fill="#c9b4ff" transform="rotate(60)"/><ellipse cy="-21" rx="14" ry="21" fill="#c9b4ff" transform="rotate(120)"/><ellipse cy="-21" rx="14" ry="21" fill="#c9b4ff" transform="rotate(180)"/><ellipse cy="-21" rx="14" ry="21" fill="#c9b4ff" transform="rotate(240)"/><ellipse cy="-21" rx="14" ry="21" fill="#c9b4ff" transform="rotate(300)"/><circle r="10" fill="#ffe08a"/></g><g transform="translate(300 208)"><ellipse cy="-12" rx="8" ry="12" fill="#ffb38a" transform="rotate(0)"/><ellipse cy="-12" rx="8" ry="12" fill="#ffb38a" transform="rotate(60)"/><ellipse cy="-12" rx="8" ry="12" fill="#ffb38a" transform="rotate(120)"/><ellipse cy="-12" rx="8" ry="12" fill="#ffb38a" transform="rotate(180)"/><ellipse cy="-12" rx="8" ry="12" fill="#ffb38a" transform="rotate(240)"/><ellipse cy="-12" rx="8" ry="12" fill="#ffb38a" transform="rotate(300)"/><circle r="6" fill="#fff0c9"/></g><g transform="translate(176 206)"><ellipse cy="-10" rx="7" ry="10" fill="#ff9fc4" transform="rotate(0)"/><ellipse cy="-10" rx="7" ry="10" fill="#ff9fc4" transform="rotate(60)"/><ellipse cy="-10" rx="7" ry="10" fill="#ff9fc4" transform="rotate(120)"/><ellipse cy="-10" rx="7" ry="10" fill="#ff9fc4" transform="rotate(180)"/><ellipse cy="-10" rx="7" ry="10" fill="#ff9fc4" transform="rotate(240)"/><ellipse cy="-10" rx="7" ry="10" fill="#ff9fc4" transform="rotate(300)"/><circle r="5" fill="#fff0c9"/></g></svg>';
  const TABS = [["today", "Today"], ["habits", "Habits"], ["tasks", "Tasks"], ["goals", "Goals"], ["insights", "Insights"], ["study", "Study"]];
  let tab = "today", open = null, month = L.monthStart(today());

  const freqText = h => h.type === "daily" ? "Every day"
    : h.type === "days" ? h.days.slice().sort((a, b) => (a + 6) % 7 - (b + 6) % 7).map(d => DAY[d]).join(" + ") + (h.time ? ` at ${h.time}` : "")
    : h.type === "every" ? (h.every === 2 ? "Every second day" : `Every ${h.every} days`)
    : `${h.times}× a ${h.type}`;
  const streakHtml = (h, t) => `<span class="streak"><b>${L.streak(state, h, t)}</b>${{ wk: "weeks", mo: "months", "×": "streak" }[L.unit(h)]}</span>`;
  const tokensLeft = t => TOKENS - Object.keys(state.rests).filter(k => k.slice(0, 7) === t.slice(0, 7)).length;

  function flower(done, total, rest) {
    const ratio = total ? done / total : 0, lit = Math.round(ratio * 10);
    const petals = Array.from({ length: 10 }, (_, i) =>
      `<path d="M0-48C-30-66-24-108 0-108S30-66 0-48Z" transform="rotate(${i * 36})" fill="${rest ? "var(--lav)" : i < lit ? COLORS[i % 2 ? 2 : 0] : "var(--line)"}" opacity="${rest ? .55 : 1}"/>`).join("");
    const big = rest ? "Rest" : total ? `${done}/${total}` : "Free";
    const small = rest ? "enjoy it" : total ? (done === total ? "in full bloom" : "done today") : "nothing due";
    return `<svg class="flower" viewBox="-112 -112 224 224" role="img" aria-label="${big} ${small}">${petals}<circle r="44" fill="var(--card)"/><text y="6" style="font:600 28px var(--display)">${big}</text><text y="24" style="font:600 11px var(--body)">${small}</text></svg>`;
  }

  function habitPin(h, t) {
    const s = L.status(state, h, t);
    const progress = h.type === "week" || h.type === "month" ? `${s.got} of ${h.times} this ${h.type}` : freqText(h);
    const n = L.streak(state, h, t), unit = { wk: "week", mo: "month", "×": "time" }[L.unit(h)];
    return `<button class="pin ${s.done ? "done" : ""}" style="--c:${h.color}" data-act="toggle" data-id="${h.id}" aria-pressed="${s.done}">
      <span class="sticker">${h.emoji}</span><span class="check">${s.done ? "✓" : ""}</span><span class="name">${esc(h.name)}</span><span class="meta">${progress}</span>
      ${n > 1 ? `<span class="tag">🔥 ${n} ${unit}s in a row</span>` : ""}</button>`;
  }

  const views = {
    today() {
      const t = today(), rest = !!state.rests[t];
      const rows = state.habits.map(h => ({ h, s: L.status(state, h, t) }));
      const due = rows.filter(r => r.s.due), other = rows.filter(r => !r.s.due);
      const hour = new Date().getHours(), hello = hour < 11 ? "good morning" : hour < 18 ? "hello, lovely" : "good evening";
      const old = Object.keys(state.notes).filter(k => k < t).sort().reverse().slice(0, 4);
      return `<div class="cover">${state.prefs.cover ? `<img src="${state.prefs.cover}" alt="">` : ART}
          <div class="tools"><button class="icon" data-act="theme" aria-label="Switch between night and blush">${state.prefs.theme === "blush" ? "☾" : "☀"}</button><button class="icon" data-act="settings" aria-label="Backup and settings">${svg("gear")}</button></div>
          <label class="photo-btn">📷 ${state.prefs.cover ? "Change photo" : "Add your photo"}<input type="file" id="f-cover" accept="image/*" hidden></label></div>
        <div class="hello"><span class="script">${hello}</span><h1>${fmt(t, { weekday: "long" })}</h1><p class="sub">${fmt(t, { day: "numeric", month: "long" })}</p></div>
        ${reviewCard()}
        <section class="card taped">${flower(due.filter(r => r.s.done).length, due.length, rest)}
          <div class="center"><button class="btn ghost" data-act="rest">${rest ? "Cancel rest day" : "Take a rest day"}</button>
          <p class="meta">${tokensLeft(t)} of ${TOKENS} pause tokens left this month</p></div></section>
        ${due.length ? `<h2>for today <span class="script">✿</span></h2><div class="board">${due.map(r => habitPin(r.h, t)).join("")}</div>` : ""}
        ${other.length ? `<h2>if you feel like it</h2><div class="board">${other.map(r => habitPin(r.h, t)).join("")}</div>` : ""}
        ${state.habits.length ? "" : '<p class="sub center">No habits yet. Add one in the Habits tab.</p>'}
        <h2>one good thing today</h2><textarea id="f-note" class="note" maxlength="280" rows="3" placeholder="What made you smile?" aria-label="One good thing today">${esc(state.notes[t] || "")}</textarea>
        ${old.length ? `<div class="board" style="margin-top:12px">${old.map(k => `<div class="sticky"><span class="meta">${fmt(k, { day: "numeric", month: "short" })}</span><p class="script">${esc(state.notes[k])}</p></div>`).join("")}</div>` : ""}`;
    },
    habits() {
      const t = today();
      if (open === null) open = state.habits[0]?.id || "";
      const title = L.date(month).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
      const lead = (L.wd(month) + 6) % 7;
      const cards = state.habits.map(h => {
        const pct = L.percent(state, h, month, t);
        let grid = "";
        if (open === h.id) {
          const c = state.checks[h.id] || {};
          let cells = ["M", "T", "W", "T", "F", "S", "S"].map(d => `<span>${d}</span>`).join("") + "<i></i>".repeat(lead);
          for (let i = 0; i < L.daysInMonth(month); i++) {
            const k = L.add(month, i);
            const cls = [c[k] ? "on" : "", state.rests[k] ? "rest" : "", h.type === "days" && h.days.includes(L.wd(k)) ? "due" : "", k === t ? "today" : ""].join(" ");
            cells += `<button class="day ${cls}" data-act="day" data-id="${h.id}" data-date="${k}" ${k > t ? "disabled" : ""} aria-label="${k}${c[k] ? ", done" : ""}" aria-pressed="${!!c[k]}">${c[k] ? "✓" : i + 1}</button>`;
          }
          grid = `<div class="month"><button class="icon" data-act="month" data-step="-1" aria-label="Previous month">‹</button><strong>${title}</strong><button class="icon" data-act="month" data-step="1" aria-label="Next month">›</button></div>
            <div class="grid">${cells}</div><button class="btn ghost wide" data-act="edit" data-id="${h.id}">Edit habit</button>`;
        }
        return `<section class="card" style="--c:${h.color}"><button class="row" style="width:100%;text-align:left" data-act="open" data-id="${h.id}" aria-expanded="${open === h.id}">
          <span class="sticker small">${h.emoji}</span><span class="grow"><div class="name">${esc(h.name)}</div><div class="meta">${freqText(h)}</div></span>${streakHtml(h, t)}</button>
          <div class="bar"><i style="width:${pct || 0}%"></i></div><div class="pill">${pct === null ? "No data yet" : pct + "%"} <span class="meta">in ${title}</span></div>${grid}</section>`;
      }).join("");
      return `<header><div><h1>Habits</h1><p class="sub">Tap a day to tick it off later</p></div></header>${cards}<button class="btn wide" data-act="edit">Add habit</button>`;
    }
  };
  Object.assign(views, { tasks, goals, insights, study });

  function render() {
    document.documentElement.dataset.theme = state.prefs.theme;
    $("view").innerHTML = (memoryOnly ? '<p class="card">This browser is blocking storage, so changes will be lost when you close the page.</p>' : "") + views[tab]();
    $("tabs").innerHTML = TABS.map(([id, name]) => `<button data-act="tab" data-id="${id}" ${tab === id ? 'aria-current="page"' : ""}>${svg(id)}${name}</button>`).join("");
  }

  // ---------- study timer: time is always computed from the clock, never counted ----------
  const remaining = () => { const t = state.timer; return !t ? 0 : t.endAt ? Math.max(0, t.endAt - Date.now()) : t.left; };
  const clock = ms => { const s = Math.ceil(ms / 1000); return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };
  const hours = m => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);

  let audio, booked = [], wake = null;
  function unlockSound() {
    try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) {}
  }
  function cancelChime() { booked.forEach(o => { try { o.stop(); } catch (e) {} }); booked = []; }
  // booked ahead on the audio clock, so it can ring even while the page is in the background
  function bookChime(delayMs) {
    cancelChime();
    if (!audio) return;
    const at = audio.currentTime + delayMs / 1000;
    for (let i = 0; i < 9; i++) {
      const o = audio.createOscillator(), g = audio.createGain(), start = at + i * .28 + Math.floor(i / 3) * .4;
      o.frequency.value = [784, 988, 1319][i % 3];
      g.gain.setValueAtTime(0, start); g.gain.linearRampToValueAtTime(.35, start + .02); g.gain.exponentialRampToValueAtTime(.001, start + .5);
      o.connect(g).connect(audio.destination); o.start(start); o.stop(start + .55); booked.push(o);
    }
  }
  async function keepAwake() {
    const want = state.prefs.awake && state.timer?.endAt && document.visibilityState === "visible";
    try {
      if (want && !wake) { wake = await navigator.wakeLock.request("screen"); wake.addEventListener("release", () => (wake = null)); }
      else if (!want && wake) { await wake.release(); wake = null; }
    } catch (e) { if (want) toast("This browser can't keep the screen on here."); }
  }
  function begin(mode, mins) {
    unlockSound();
    state.timer = { mode, subject: state.prefs.subject.trim(), total: mins * 60000, endAt: Date.now() + mins * 60000, left: 0 };
    save(); bookChime(mins * 60000); keepAwake();
  }
  function log(t, ms, when) {
    const mins = Math.round(ms / 60000);
    if (t.mode === "study" && mins >= 1) state.sessions.push({ id: uid(), date: L.key(new Date(when)), subject: t.subject, mins });
  }
  function tick() {
    const t = state.timer;
    if (!t) return;
    if (t.endAt && remaining() === 0) {
      const late = Date.now() - t.endAt > 5000;
      log(t, t.total, t.endAt); state.timer = null; save(); keepAwake();
      if (late || !audio) cancelChime();
      if (late) { unlockSound(); bookChime(0); }
      navigator.vibrate?.([400, 200, 400, 200, 600]);
      toast(t.mode === "study" ? "Session done and saved. Time for a break?" : "Break is over. Ready for the next round?");
      render();
    } else if ($("clock")) {
      $("clock").textContent = clock(remaining());
      $("arc").style.strokeDashoffset = 100 - remaining() / t.total * 100;
    }
  }

  function study() {
    const t = state.timer, p = state.prefs, now = today(), monday = L.weekStart(now);
    const week = Array.from({ length: 7 }, (_, i) => L.add(monday, i));
    const perDay = week.map(k => state.sessions.filter(x => x.date === k).reduce((a, x) => a + x.mins, 0));
    const total = perDay.reduce((a, b) => a + b, 0), max = Math.max(60, ...perDay);
    const subjects = [...new Set(state.sessions.map(x => x.subject).filter(Boolean))];
    const left = t ? remaining() : p.len * 60000;
    const label = !t ? "ready" : !t.endAt ? "paused" : t.mode === "break" ? "break" : "focus";
    const chip = (act, v, cur, text) => `<button class="chip widechip" data-act="${act}" data-id="${v}" aria-pressed="${v === cur}">${text}</button>`;
    const custom = ![30, 45, 60].includes(p.len);
    return `<header><h1>Study</h1></header>
      <svg class="dial" viewBox="0 0 120 120" role="img" aria-label="Timer"><circle cx="60" cy="60" r="52" class="track"/>
        <circle id="arc" cx="60" cy="60" r="52" pathLength="100" class="arc ${t?.mode === "break" ? "brk" : ""}" style="stroke-dashoffset:${t ? 100 - left / t.total * 100 : 0}" transform="rotate(-90 60 60)"/>
        <text id="clock" x="60" y="64">${clock(left)}</text><text x="60" y="82" class="small">${label}</text></svg>
      ${t ? `<p class="center sub">${t.mode === "break" ? "Break" : esc(t.subject) || "No subject"}</p>
        <div class="row" style="margin-top:10px"><button class="btn grow" data-act="${t.endAt ? "pause" : "resume"}">${t.endAt ? "Pause" : "Resume"}</button><button class="btn ghost grow" data-act="stop">Stop</button></div>`
      : `<label for="f-subject">Subject</label><input type="text" id="f-subject" maxlength="60" list="subjects" value="${esc(p.subject)}" placeholder="e.g. Statistics">
        <datalist id="subjects">${subjects.map(x => `<option value="${esc(x)}">`).join("")}</datalist>
        <label>Minutes</label><div class="chips">${[30, 45, 60].map(m => chip("len", m, p.len, m)).join("")}
          <input type="number" id="f-len" class="custom ${custom ? "on" : ""}" min="1" max="600" inputmode="numeric" placeholder="Custom" aria-label="Custom minutes" value="${custom ? p.len : ""}"></div>
        <button class="btn wide" data-act="start">Start studying</button>
        <label>Break minutes</label><div class="chips">${[5, 10, 15].map(m => chip("brk", m, p.rest, m)).join("")}</div>
        <button class="btn ghost wide" data-act="startbreak">Start break</button>`}
      <button class="btn ghost wide" data-act="awake" aria-pressed="${p.awake}">Keep screen on: ${p.awake ? "On" : "Off"}</button>
      <section class="card"><div class="meta">This week</div><h2 style="margin:0 0 10px">${hours(total)}</h2>
        <div class="week">${week.map((k, i) => `<div title="${perDay[i]} min"><span class="col"><i style="height:${perDay[i] / max * 100}%"></i></span><span class="meta">${"MTWTFSS"[i]}</span></div>`).join("")}</div></section>
      <h2>History</h2><div class="list">${state.sessions.slice(-30).reverse().map(x => `<div class="habit"><span class="grow"><div class="name">${esc(x.subject) || "No subject"}</div>
        <div class="meta">${L.date(x.date).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })} · ${hours(x.mins)}</div></span>
        <button class="icon" data-act="delsession" data-id="${x.id}" aria-label="Delete session">✕</button></div>`).join("") || '<p class="sub">Your finished sessions appear here.</p>'}</div>`;
  }

  // ---------- tasks ----------
  let day = today(), newTask = "";
  const fmt = (k, o) => L.date(k).toLocaleDateString("en-GB", o);
  const tasksOn = k => state.tasks.filter(x => x.date === k);

  function moodChart(week) {
    const x = i => 26 + i * 47, y = v => 108 - (v - 1) * 10.5;
    let out = [1, 5, 10].map(v => `<line x1="20" x2="314" y1="${y(v)}" y2="${y(v)}" class="gl"/><text x="12" y="${y(v) + 3}">${v}</text>`).join("");
    out += week.map((k, i) => `<text x="${x(i)}" y="126">${"MTWTFSS"[i]}</text>`).join("");
    for (const [key, name, color] of MOODS) {
      let path = "", pen = "M", dots = "";
      week.forEach((k, i) => {
        const v = state.mood[k]?.[key];
        if (!v) { pen = "M"; return; }
        path += `${pen}${x(i)} ${y(v)}`; pen = "L";
        dots += `<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="${color}" stroke="var(--card)" stroke-width="2"><title>${name} ${v}</title></circle>`;
      });
      out += `<path d="${path}" fill="none" stroke="${color}" stroke-width="2"/>${dots}`;
    }
    return `<svg class="chart" viewBox="0 0 320 132" role="img" aria-label="Energy, focus and motivation this week">${out}</svg>
      <div class="legend">${MOODS.map(m => `<span><i style="background:${m[2]}"></i>${m[1]}</span>`).join("")}</div>`;
  }

  function tasks() {
    const monday = L.weekStart(day), week = Array.from({ length: 7 }, (_, i) => L.add(monday, i));
    const list = tasksOn(day), done = list.filter(x => x.done).length, mood = state.mood[day] || {};
    const strip = week.map(k => {
      const l = tasksOn(k), d = l.filter(x => x.done).length;
      return `<button class="dchip ${k === today() ? "now" : ""}" data-act="pick" data-id="${k}" aria-pressed="${k === day}">${fmt(k, { weekday: "short" })}<b>${L.date(k).getDate()}</b>
        <span class="mini"><i style="width:${l.length ? d / l.length * 100 : 0}%"></i></span><small>${l.length ? `${d}/${l.length}` : "–"}</small></button>`;
    }).join("");
    return `<header><h1>Tasks</h1></header>
      <div class="month"><button class="icon" data-act="week" data-step="-7" aria-label="Previous week">‹</button><strong>${fmt(monday, { day: "numeric", month: "short" })} – ${fmt(week[6], { day: "numeric", month: "short", year: "numeric" })}</strong><button class="icon" data-act="week" data-step="7" aria-label="Next week">›</button></div>
      <div class="strip">${strip}</div>
      <h2>${day === today() ? "Today" : fmt(day, { weekday: "long", day: "numeric", month: "long" })}</h2>
      <div class="bar" style="--c:var(--mint)"><i style="width:${list.length ? done / list.length * 100 : 0}%"></i></div>
      <div class="list">${list.map(x => `<div class="habit ${x.done ? "done" : ""}" style="--c:var(--mint)">
        <button class="check" data-act="tcheck" data-id="${x.id}" aria-pressed="${x.done}" aria-label="Done">${x.done ? "✓" : ""}</button>
        <span class="grow name">${esc(x.text)}</span>
        <button class="icon" data-act="tedit" data-id="${x.id}" aria-label="Edit task">✎</button>
        <button class="icon" data-act="tdel" data-id="${x.id}" aria-label="Delete task">✕</button></div>`).join("") || '<p class="sub">No tasks for this day yet.</p>'}</div>
      <div class="row" style="margin-top:12px"><input type="text" id="f-task" maxlength="140" placeholder="New task" aria-label="New task" value="${esc(newTask)}"><button class="btn" data-act="tadd">Add</button></div>
      <button class="btn ghost wide" data-act="tcopy">Copy ${day === today() ? "yesterday's" : "the previous day's"} list</button>
      <section class="card"><h2 style="margin:0">How do you feel?</h2>${MOODS.map(([key, name, color]) => `<label for="m-${key}">${name}: <output id="o-${key}">${mood[key] || "not set"}</output></label>
        <input type="range" id="m-${key}" data-mood="${key}" min="1" max="10" value="${mood[key] || 5}" style="accent-color:${color}">`).join("")}
        ${moodChart(week)}</section>`;
  }

  function taskEditor() {
    sheet(`<h2 style="margin-top:0">Edit task</h2><label for="t-text">Task</label><input type="text" id="t-text" maxlength="140" value="${esc(draft.text)}">
      <label for="t-date">Day</label><input type="date" id="t-date" value="${draft.date}">
      <button class="btn wide" data-act="tsave">Save task</button><button class="btn ghost wide" data-act="close">Cancel</button>`);
  }

  // ---------- goals ----------
  function goalGain(g) {
    const monday = L.weekStart(today());
    const before = Object.keys(g.log).filter(k => k < monday).sort().pop();
    return g.pct - (before ? g.log[before] : g.start);
  }
  function dueText(g) {
    if (!g.deadline) return "No deadline";
    const n = L.diff(today(), g.deadline), on = fmt(g.deadline, { day: "numeric", month: "short", year: "numeric" });
    return g.pct >= 100 ? "Done" : n < 0 ? `Overdue since ${on}` : n === 0 ? "Due today" : `${on} · ${n} days left`;
  }
  function goalCard(g) {
    const gain = goalGain(g);
    return `<section class="card goal" style="--c:${COLORS[AREAS.indexOf(g.area)]}">${g.photo ? `<img src="${g.photo}" alt="">` : ""}<div class="row"><span class="grow"><div class="name">${esc(g.title)}</div><div class="meta">${dueText(g)}</div></span>
      <button class="icon" data-act="gpin" data-id="${g.id}" aria-pressed="${g.pinned}" aria-label="Pin as priority">${g.pinned ? "★" : "☆"}</button></div>
      <div class="bar"><i style="width:${g.pct}%"></i></div><div class="row"><span class="grow pill">${g.pct}% <span class="meta">${gain ? `${gain > 0 ? "+" : ""}${gain} this week` : "no change this week"}</span></span>
      <button class="btn ghost" data-act="gedit" data-id="${g.id}">Update</button></div></section>`;
  }
  function goals() {
    const order = (a, b) => (a.deadline || "9999").localeCompare(b.deadline || "9999");
    const pinned = state.goals.filter(g => g.pinned).sort(order);
    return `<header><div><h1>Goals</h1><p class="sub">Update your progress once a week</p></div></header>
      ${pinned.length ? `<h2>★ Priority</h2>${pinned.map(goalCard).join("")}` : ""}
      ${AREAS.map(a => { const l = state.goals.filter(g => g.area === a && !g.pinned).sort(order); return l.length ? `<h2>${esc(a)}</h2>${l.map(goalCard).join("")}` : ""; }).join("")}
      ${state.goals.length ? "" : '<section class="card"><p>No goals yet. Add your first goal for 2027.</p></section>'}
      <button class="btn wide" data-act="gedit">Add goal</button>`;
  }
  function goalEditor() {
    const g = draft;
    sheet(`<h2 style="margin-top:0">${g.isNew ? "New goal" : "Update goal"}</h2>
      <label for="g-title">Goal</label><input type="text" id="g-title" maxlength="100" value="${esc(g.title)}">
      <label for="g-area">Life area</label><select id="g-area">${AREAS.map(a => `<option ${a === g.area ? "selected" : ""}>${esc(a)}</option>`).join("")}</select>
      <label>Vision photo (optional)</label><img id="g-prev" class="prev" alt="" ${g.photo ? `src="${g.photo}"` : "hidden"}>
      <label class="btn ghost wide filebtn">📷 Choose photo<input type="file" id="f-goalphoto" accept="image/*" hidden></label>
      <label for="g-pct">Progress: <output id="g-out">${g.pct}%</output></label><input type="range" id="g-pct" min="0" max="100" step="5" value="${g.pct}">
      <label for="g-date">Deadline (optional)</label><input type="date" id="g-date" value="${g.deadline}">
      <button class="btn wide" data-act="gsave">Save goal</button><button class="btn ghost wide" data-act="close">Cancel</button>
      ${g.isNew ? "" : '<button class="btn ghost wide" data-act="gdel">Delete goal</button>'}`);
  }

  // ---------- insights ----------
  let picked = "";
  function insights() {
    const now = today(), from = L.add(now, -29);
    const days = Array.from({ length: 30 }, (_, i) => ({ k: L.add(from, i), s: L.dayScore(state, L.add(from, i)) }));
    const avg = list => { const d = list.filter(x => x?.due); const due = d.reduce((a, x) => a + x.due, 0); return due ? Math.round(d.reduce((a, x) => a + x.done, 0) / due * 100) : null; };
    const say = d => `${fmt(d.k, { weekday: "short", day: "numeric", month: "short" })}: ${d.s?.rest ? "rest day" : d.s ? `${d.s.done} of ${d.s.due} done` : "nothing tracked"}`;
    const bars = days.map((d, i) => {
      const h = d.s?.due ? Math.max(2, d.s.done / d.s.due * 90) : d.s?.rest ? 6 : 0;
      return `<rect x="${24 + i * 9.8}" y="${100 - h}" width="7.8" height="${h}" rx="2" fill="${d.s?.rest ? "var(--mint)" : "var(--lav)"}"/>
        <rect class="hit" data-act="bar" data-id="${d.k}" x="${23 + i * 9.8}" y="5" width="9.8" height="100"><title>${say(d)}</title></rect>`;
    }).join("");
    const grid = [0, 50, 100].map(v => `<line x1="24" x2="318" y1="${100 - v * .9}" y2="${100 - v * .9}" class="gl"/><text x="11" y="${103 - v * .9}">${v}%</text>`).join("");

    const monday = L.weekStart(now), span = L.diff(monday, now) + 1;
    const scores = start => Array.from({ length: span }, (_, i) => L.dayScore(state, L.add(start, i)));
    const cur = avg(scores(monday)), prev = avg(scores(L.add(monday, -7)));
    const change = cur === null || prev === null ? "No data for last week yet." : cur === prev ? "Same as last week." : `${cur > prev ? "▲ Up" : "▼ Down"} ${Math.abs(cur - prev)} points.`;

    const ranked = state.habits.map(h => ({ h, p: L.rate(state, h, from, now, now) })).sort((a, b) => (b.p ?? -1) - (a.p ?? -1));
    const attention = [
      ...ranked.filter(r => r.p !== null && r.p < 50 && L.diff(L.start(state, r.h), now) >= 6).map(r => `${esc(r.h.name)}: ${r.p}% in the last 30 days`),
      ...state.goals.filter(g => g.pct < 100 && g.deadline && (L.diff(now, g.deadline) < 0 || (L.diff(now, g.deadline) <= 14 && g.pct < 80))).map(g => `${esc(g.title)}: ${g.pct}%, ${dueText(g)}`)
    ];
    const open = state.tasks.filter(x => !x.done && x.date < now && x.date >= L.add(now, -7)).length;
    if (open) attention.push(`${open} unfinished task${open > 1 ? "s" : ""} from the last 7 days`);

    const all = avg(days.map(d => d.s));
    return `<header><h1>Insights</h1></header>
      ${reviewHistory()}
      <section class="card"><div class="meta">Consistency, last 30 days</div><h2 style="margin:0 0 6px">${all === null ? "No data yet" : all + "%"}</h2>
        <svg class="chart" viewBox="0 0 320 118" role="img" aria-label="Daily consistency">${grid}${bars}<text x="42" y="114">${fmt(from, { day: "numeric", month: "short" })}</text><text x="300" y="114">Today</text></svg>
        <p class="meta">${picked ? say(days.find(d => d.k === picked) || days[29]) : "Tap a bar to see the day. Short mint bars are rest days."}</p></section>
      <section class="card"><div class="meta">This week compared with the same days last week</div><h2 style="margin:0">${cur === null ? "–" : cur + "%"} <span class="meta">last week ${prev === null ? "–" : prev + "%"}</span></h2><p>${change}</p></section>
      <section class="card"><h2 style="margin:0">Habit ranking</h2><p class="meta">Last 30 days</p>${ranked.map((r, i) => `<div style="--c:${r.h.color};margin-top:10px"><div class="row"><span class="grow">${i + 1}. ${esc(r.h.name)}</span><span class="meta">${r.p === null ? "no data yet" : r.p + "%"}</span></div><div class="bar" style="margin:4px 0"><i style="width:${r.p || 0}%"></i></div></div>`).join("")}</section>
      <section class="card"><h2 style="margin:0 0 8px">Needs attention</h2>${attention.map(a => `<p style="margin-top:6px">⚠ ${a}</p>`).join("") || '<p class="sub">Nothing right now.</p>'}</section>`;
  }

  // ---------- weekly review: numbers fill themselves in, the rest is taps ----------
  const FEELS = ["😔", "😕", "🙂", "😊", "🤩"];
  const GOOD = ["Sport", "Study", "Creativity", "Reading", "Friends", "Rest", "Sleep", "Me time"];
  // on Monday you still review the week that just ended
  const reviewWeek = () => { const t = today(); return L.wd(t) === 1 ? L.add(t, -7) : L.weekStart(t); };

  function weekFacts(from) {
    const to = L.add(from, 6), now = today(), inWeek = k => k >= from && k <= to;
    const habits = state.habits.map(h => ({ h, n: Object.keys(state.checks[h.id] || {}).filter(inWeek).length, p: L.rate(state, h, from, to, now) }));
    const tasks = state.tasks.filter(x => inWeek(x.date));
    const mins = state.sessions.filter(x => inWeek(x.date)).reduce((a, x) => a + x.mins, 0);
    return { habits, tasks: tasks.length, done: tasks.filter(x => x.done).length, mins, over: to < now };
  }

  function reviewSheet() {
    const d = draft, f = weekFacts(d.week);
    const wins = f.habits.filter(x => x.n).map(x => `${x.h.emoji} ${x.n}×`);
    const slipped = f.habits.filter(x => x.p !== null && x.p < 100 && x.h.type !== "month").map(x => `${x.h.emoji} ${esc(x.h.name)}`);
    const chips = (act, list, chosen) => `<div class="chips">${list.map(x => `<button class="chip widechip pad" data-act="${act}" data-id="${esc(x)}" aria-pressed="${chosen.includes(x)}">${esc(x)}</button>`).join("")}</div>`;
    const focusList = [...new Set([...state.habits.map(h => h.name), "Study", "Rest", "Sleep", ...d.focus])];
    sheet(`<h2 style="margin-top:0">Your week <span class="script">${fmt(d.week, { day: "numeric", month: "short" })} – ${fmt(L.add(d.week, 6), { day: "numeric", month: "short" })}</span></h2>
      <div class="facts"><p><b>Done:</b> ${wins.join("  ") || "no ticks yet"}</p><p><b>Tasks:</b> ${f.done} of ${f.tasks} · <b>Study:</b> ${hours(f.mins)}</p>
      <p><b>${f.over ? "Slipped" : "Still open"}:</b> ${slipped.join(", ") || "nothing 🎉"}</p></div>
      <label>How was it?</label><div class="chips">${FEELS.map((x, i) => `<button class="chip feel" data-act="rfeel" data-id="${i + 1}" aria-label="${i + 1} of 5" aria-pressed="${d.feel === i + 1}">${x}</button>`).join("")}</div>
      <label>What went well?</label>${chips("rgood", GOOD, d.good)}
      <label>Focus next week (up to 3)</label>${chips("rfocus", focusList, d.focus)}
      <label for="r-note">Anything else? (optional)</label><input type="text" id="r-note" maxlength="200" value="${esc(d.note)}">
      <button class="btn wide" data-act="rsave">Save my week</button><button class="btn ghost wide" data-act="close">Cancel</button>`);
  }
  // redraw the sheet without losing the scroll position
  function redrawReview() {
    const y = $("sheet").firstChild.scrollTop;
    draft.note = $("r-note").value; reviewSheet(); $("sheet").firstChild.scrollTop = y;
  }
  function reviewCard() {
    const wk = reviewWeek(), r = state.reviews[wk];
    const last = state.reviews[L.add(L.weekStart(today()), -7)];
    const due = !r && [0, 1].includes(L.wd(today()));
    return `${last?.focus.length ? `<p class="focusline">This week's focus: <b>${last.focus.map(esc).join(" · ")}</b></p>` : ""}
      ${due ? '<section class="card center"><p class="script big">How was your week?</p><button class="btn" data-act="review">1-minute review</button></section>' : ""}`;
  }
  function reviewHistory() {
    const keys = Object.keys(state.reviews).sort().reverse();
    return `<section class="card"><h2 style="margin:0">Weekly review</h2><p class="meta">Takes about a minute</p>
      <button class="btn wide" data-act="review">${state.reviews[reviewWeek()] ? "Edit this week's review" : "Review my week"}</button>
      ${keys.slice(0, 8).map(k => { const r = state.reviews[k]; return `<button class="past" data-act="review" data-id="${k}"><span>${FEELS[r.feel - 1] || "🌸"}</span><span class="grow"><b>Week of ${fmt(k, { day: "numeric", month: "short" })}</b><span class="meta">${[...r.good, r.note].filter(Boolean).map(esc).join(" · ")}</span></span></button>`; }).join("")}</section>`;
  }

  // ---------- bottom sheets ----------
  let draft = null;
  const sheet = html => { $("sheet").innerHTML = `<div class="panel" role="dialog" aria-modal="true">${html}</div>`; $("sheet").hidden = false; };
  const closeSheet = () => { $("sheet").hidden = true; $("sheet").innerHTML = ""; draft = null; };

  function editor() {
    const d = draft, num = d.type === "every" ? "every" : "times";
    sheet(`<h2 style="margin-top:0">${d.isNew ? "New habit" : "Edit habit"}</h2>
      <label for="f-name">Name</label><input type="text" id="f-name" maxlength="60" value="${esc(d.name)}">
      <label for="f-type">How often</label><select id="f-type">${[["daily", "Daily"], ["days", "Weekly, on fixed days"], ["week", "Weekly, any days"], ["month", "Monthly"], ["every", "Every few days"]].map(([v, n]) => `<option value="${v}" ${d.type === v ? "selected" : ""}>${n}</option>`).join("")}</select>
      ${d.type === "days" ? `<label>Days</label><div class="chips">${[1, 2, 3, 4, 5, 6, 0].map(n => `<button class="chip" data-act="wd" data-id="${n}" aria-pressed="${d.days.includes(n)}">${DAY[n]}</button>`).join("")}</div>
        <label for="f-time">Time (optional)</label><input type="time" id="f-time" value="${d.time}">` : ""}
      ${["week", "month", "every"].includes(d.type) ? `<label for="f-num">${num === "every" ? "Every how many days" : "How many times a " + d.type}</label><input type="number" id="f-num" min="${num === "every" ? 2 : 1}" max="31" value="${d[num]}">` : ""}
      <label>Sticker</label><div class="chips">${EMOJI.map(x => `<button class="chip" data-act="emoji" data-id="${x}" aria-pressed="${d.emoji === x}">${x}</button>`).join("")}</div>
      <label>Color</label><div class="chips">${COLORS.map((c, i) => `<button class="sw" style="--c:${c}" data-act="color" data-id="${c}" aria-label="Color ${i + 1}" aria-pressed="${d.color === c}"></button>`).join("")}</div>
      <button class="btn wide" data-act="savehabit">Save habit</button>
      <button class="btn ghost wide" data-act="close">Cancel</button>
      ${d.isNew ? "" : '<button class="btn ghost wide" data-act="delete">Delete habit</button>'}`);
  }
  function readForm() {
    if (!draft) return;
    draft.name = $("f-name").value;
    if ($("f-time")) draft.time = $("f-time").value;
    if ($("f-num")) draft[draft.type === "every" ? "every" : "times"] = +$("f-num").value;
  }

  function settings() {
    sheet(`<h2 style="margin-top:0">Backup</h2><p class="sub">Your data stays on this device. Save a backup file now and then.</p>
      <button class="btn wide" data-act="export">Export backup file</button>
      <button class="btn ghost wide" data-act="copy">Copy backup as text</button>
      <label for="f-file">Import a backup file</label><input type="file" id="f-file" accept=".json,application/json">
      <button class="btn ghost wide" data-act="close">Close</button>`);
  }

  async function exportFile() {
    const filename = `bloom-backup-${today()}.json`, data = JSON.stringify(state, null, 2);
    try {
      if (window.claude?.use) {
        const dl = await window.claude.use("downloads");
        if (!dl) return toast("Downloads aren't available here. Use Copy instead.");
        await dl.save({ filename, data });
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([data], { type: "application/json" }));
        a.download = filename; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      }
    } catch (e) { toast("Export didn't finish. Try again or use Copy."); }
  }

  async function importFile(file) {
    let data = null;
    try { data = clean(JSON.parse(await file.text())); } catch (e) {}
    if (!data) return toast("That file isn't a Bloom backup.");
    sheet(`<h2 style="margin-top:0">Replace your data?</h2><p>The backup has ${data.habits.length} habits. It replaces everything in the app now.</p>
      <button class="btn wide" data-act="doimport">Replace with backup</button><button class="btn ghost wide" data-act="close">Keep current data</button>`);
    draft = { incoming: data };
  }

  // ---------- actions ----------
  // photos are shrunk before saving so they fit in the phone's storage
  async function shrink(file) {
    const img = await createImageBitmap(file, { imageOrientation: "from-image" });
    const f = Math.min(1, 800 / Math.max(img.width, img.height));
    const c = Object.assign(document.createElement("canvas"), { width: Math.round(img.width * f), height: Math.round(img.height * f) });
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.78);
  }
  async function pickPhoto(input) {
    let url;
    try { url = await shrink(input.files[0]); } catch (e) { return toast("That picture couldn't be opened. Try another one."); }
    if (input.id === "f-goalphoto") {
      if (draft) { draft.photo = url; $("g-prev").src = url; $("g-prev").hidden = false; }
      return;
    }
    const before = state.prefs.cover;
    state.prefs.cover = url; save();
    if (memoryOnly) { state.prefs.cover = before; save(); toast("No room for that photo on this device."); }
    render();
  }
  function petals() {
    for (let i = 0; i < 28; i++) {
      const p = document.createElement("i");
      p.className = "petal";
      p.style.cssText = `left:${Math.random() * 100}vw;background:${COLORS[i % 3]};animation-delay:${Math.random() * .6}s`;
      document.body.append(p);
      setTimeout(() => p.remove(), 3600);
    }
  }

  function toggle(id, k) {
    const c = (state.checks[id] ||= {});
    if (c[k]) delete c[k]; else { c[k] = 1; navigator.vibrate?.(20); }
    save();
  }

  const actions = {
    tab: b => { tab = b.dataset.id; scrollTo(0, 0); },
    toggle: b => {
      const full = () => { const x = L.dayScore(state, today()); return !!x?.due && x.done === x.due; };
      const before = full();
      toggle(b.dataset.id, today());
      if (!before && full()) petals();
    },
    day: b => toggle(b.dataset.id, b.dataset.date),
    open: b => { open = open === b.dataset.id ? "" : b.dataset.id; },
    month: b => {
      month = +b.dataset.step > 0 ? L.nextMonth(month) : L.monthStart(L.add(month, -1));
    },
    rest: () => {
      const t = today();
      if (state.rests[t]) delete state.rests[t];
      else if (tokensLeft(t) > 0) state.rests[t] = 1;
      else return toast("No pause tokens left this month.");
      save();
    },
    edit: b => {
      const h = state.habits.find(x => x.id === b.dataset.id);
      draft = h ? { ...h, days: [...h.days] } : { isNew: true, id: uid(), name: "", emoji: "🌸", color: COLORS[0], type: "daily", days: [], times: 1, every: 2, time: "", created: today() };
      editor();
    },
    wd: b => { readForm(); const n = +b.dataset.id; draft.days = draft.days.includes(n) ? draft.days.filter(x => x !== n) : [...draft.days, n]; editor(); },
    color: b => { readForm(); draft.color = b.dataset.id; editor(); },
    savehabit: () => {
      readForm();
      if (!draft.name.trim()) return toast("Give the habit a name.");
      if (draft.type === "days" && !draft.days.length) return toast("Pick at least one day.");
      const { isNew, ...h } = draft; h.name = h.name.trim();
      const habits = isNew ? [...state.habits, h] : state.habits.map(x => (x.id === h.id ? h : x));
      state = clean({ ...state, habits }); open = h.id; save(); closeSheet();
    },
    delete: b => {
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Tap again to delete with all its history"; return "keep"; }
      state.habits = state.habits.filter(x => x.id !== draft.id); delete state.checks[draft.id]; save(); closeSheet();
    },
    len: b => { state.prefs.len = +b.dataset.id; save(); },
    brk: b => { state.prefs.rest = +b.dataset.id; save(); },
    start: () => begin("study", state.prefs.len),
    startbreak: () => begin("break", state.prefs.rest),
    pause: () => { const t = state.timer; if (!t?.endAt) return; t.left = remaining() || 1; t.endAt = 0; cancelChime(); save(); keepAwake(); },
    resume: () => { const t = state.timer; if (!t || t.endAt) return; unlockSound(); t.endAt = Date.now() + t.left; bookChime(t.left); t.left = 0; save(); keepAwake(); },
    stop: () => {
      const t = state.timer; if (!t) return;
      const spent = t.total - remaining();
      cancelChime(); log(t, spent, Date.now()); state.timer = null; save(); keepAwake();
      if (t.mode === "study") toast(spent >= 30000 ? "Stopped. Your time was saved." : "Stopped. Under a minute, so nothing was saved.");
    },
    awake: () => { state.prefs.awake = !state.prefs.awake; save(); keepAwake(); },
    delsession: b => {
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Sure?"; return "keep"; }
      state.sessions = state.sessions.filter(x => x.id !== b.dataset.id); save();
    },
    pick: b => { day = b.dataset.id; },
    week: b => { day = L.add(day, +b.dataset.step); },
    tadd: () => { const text = newTask.trim(); if (!text) return "keep"; state.tasks.push({ id: uid(), date: day, text, done: false }); newTask = ""; save(); },
    tcheck: b => { const x = state.tasks.find(t => t.id === b.dataset.id); x.done = !x.done; save(); },
    tedit: b => { draft = { ...state.tasks.find(t => t.id === b.dataset.id) }; taskEditor(); },
    tsave: () => {
      const text = $("t-text").value.trim(); if (!text) return toast("Write what the task is.");
      Object.assign(state.tasks.find(t => t.id === draft.id), { text, date: $("t-date").value || draft.date }); save(); closeSheet();
    },
    tdel: b => {
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Sure?"; return "keep"; }
      state.tasks = state.tasks.filter(t => t.id !== b.dataset.id); save();
    },
    tcopy: () => {
      const from = tasksOn(L.add(day, -1)), have = new Set(tasksOn(day).map(t => t.text));
      const add = from.filter(t => !have.has(t.text));
      if (!add.length) return toast(from.length ? "Those tasks are already here." : "The day before has no tasks.");
      add.forEach(t => state.tasks.push({ id: uid(), date: day, text: t.text, done: false })); save();
    },
    gpin: b => { const g = state.goals.find(x => x.id === b.dataset.id); g.pinned = !g.pinned; save(); },
    gedit: b => {
      const g = state.goals.find(x => x.id === b.dataset.id);
      draft = g ? { ...g } : { isNew: true, id: uid(), title: "", area: AREAS[0], pct: 0, deadline: "", pinned: false, photo: "", log: {} };
      goalEditor();
    },
    gsave: () => {
      const title = $("g-title").value.trim(); if (!title) return toast("Give the goal a name.");
      const { isNew, ...g } = draft, pct = +$("g-pct").value;
      Object.assign(g, { title, pct, area: $("g-area").value, deadline: $("g-date").value, start: isNew ? pct : g.start });
      g.log = { ...g.log, [L.weekStart(today())]: pct };
      state.goals = isNew ? [...state.goals, g] : state.goals.map(x => (x.id === g.id ? g : x)); save(); closeSheet();
    },
    gdel: b => {
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Tap again to delete this goal"; return "keep"; }
      state.goals = state.goals.filter(x => x.id !== draft.id); save(); closeSheet();
    },
    bar: b => { picked = b.dataset.id; },
    theme: () => { state.prefs.theme = state.prefs.theme === "blush" ? "night" : "blush"; save(); },
    emoji: b => { readForm(); draft.emoji = b.dataset.id; editor(); },
    review: b => {
      const week = b.dataset.id || reviewWeek(), r = state.reviews[week];
      draft = { week, feel: r?.feel || 0, good: [...(r?.good || [])], focus: [...(r?.focus || [])], note: r?.note || "" };
      reviewSheet();
    },
    rfeel: b => { draft.feel = +b.dataset.id; redrawReview(); return "keep"; },
    rgood: b => { const x = b.dataset.id; draft.good = draft.good.includes(x) ? draft.good.filter(y => y !== x) : [...draft.good, x]; redrawReview(); return "keep"; },
    rfocus: b => {
      const x = b.dataset.id;
      if (draft.focus.includes(x)) draft.focus = draft.focus.filter(y => y !== x);
      else if (draft.focus.length < 3) draft.focus.push(x);
      else { toast("Pick up to 3, so it stays doable."); return "keep"; }
      redrawReview(); return "keep";
    },
    rsave: () => {
      const { week, ...r } = draft; r.note = $("r-note").value.trim();
      state.reviews[week] = r; save(); closeSheet(); toast("Week saved. Proud of you 🌸");
    },
    settings, close: closeSheet, export: exportFile,
    copy: async () => {
      try { await navigator.clipboard.writeText(JSON.stringify(state)); toast("Backup copied. Paste it into a note to keep it."); }
      catch (e) { toast("Copying was blocked. Use Export instead."); }
    },
    doimport: () => { state = draft.incoming; open = null; save(); closeSheet(); toast("Backup imported."); }
  };

  document.addEventListener("click", e => {
    const b = e.target.closest("[data-act]");
    if (!b) { if (e.target.id === "sheet") closeSheet(); return; }
    if (actions[b.dataset.act](b) !== "keep") render();
  });
  document.addEventListener("change", e => {
    if (e.target.dataset.mood) render();
    if (e.target.id === "f-type") { readForm(); draft.type = e.target.value; editor(); }
    if (e.target.id === "f-file" && e.target.files[0]) importFile(e.target.files[0]);
    if (["f-cover", "f-goalphoto"].includes(e.target.id) && e.target.files[0]) pickPhoto(e.target);
  });

  document.addEventListener("input", e => {
    const t = e.target;
    if (t.id === "f-task") newTask = t.value;
    if (t.id === "f-note") { if (t.value.trim()) state.notes[today()] = t.value; else delete state.notes[today()]; save(); }
    if (t.id === "g-pct") $("g-out").textContent = t.value + "%";
    if (t.dataset.mood) {
      (state.mood[day] ||= { e: 0, f: 0, m: 0 })[t.dataset.mood] = +t.value; save();
      $("o-" + t.dataset.mood).textContent = t.value;
    }
    if (e.target.id === "f-subject") { state.prefs.subject = e.target.value; save(); }
    if (e.target.id === "f-len" && +e.target.value >= 1) {
      state.prefs.len = Math.min(600, Math.round(+e.target.value)); save(); $("clock").textContent = clock(state.prefs.len * 60000);
      document.querySelectorAll('[data-act="len"]').forEach(c => c.setAttribute("aria-pressed", +c.dataset.id === state.prefs.len));
    }
  });
  setInterval(tick, 250);
  document.addEventListener("visibilitychange", () => { tick(); keepAwake(); });

  document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.id === "f-task") { actions.tadd(); render(); $("f-task").focus(); } });

  // new day while the app stays open
  let seen = today();
  const rollover = () => { if (today() !== seen) { seen = day = today(); month = L.monthStart(seen); render(); } };
  document.addEventListener("visibilitychange", rollover);
  setInterval(rollover, 60000);

  save();
  render();
  tick();
  keepAwake();
})();

// installed app only: work offline and ask the phone not to clear the data
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
navigator.storage?.persist?.();
