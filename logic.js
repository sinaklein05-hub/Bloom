// Date and streak rules. Pure functions, no screen code.
const L = (() => {
  const pad = n => String(n).padStart(2, "0");
  const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const date = k => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d, 12); };
  const add = (k, n) => { const d = date(k); d.setDate(d.getDate() + n); return key(d); };
  const diff = (a, b) => Math.round((date(b) - date(a)) / 864e5);
  const wd = k => date(k).getDay();
  const weekStart = k => add(k, -((wd(k) + 6) % 7));
  const monthStart = k => k.slice(0, 8) + "01";
  const daysInMonth = k => new Date(+k.slice(0, 4), +k.slice(5, 7), 0).getDate();
  const nextMonth = k => add(monthStart(k), daysInMonth(k));
  const checksOf = (s, h) => s.checks[h.id] || {};
  const start = (s, h) => Object.keys(checksOf(s, h)).reduce((a, b) => (b < a ? b : a), h.created);
  const isFixed = h => h.type === "daily" || h.type === "days";
  const onDay = (h, k) => h.type === "daily" || (h.type === "days" && h.days.includes(wd(k)));
  const count = (s, h, from, to) => Object.keys(checksOf(s, h)).filter(k => k >= from && k <= to).length;
  const restsBetween = (s, a, b) => Object.keys(s.rests).filter(k => k > a && k < b).length;

  function streak(s, h, today) {
    const c = checksOf(s, h), first = start(s, h);
    let n = 0;
    if (isFixed(h)) {
      for (let k = today; k >= first; k = add(k, -1)) {
        if (!onDay(h, k)) continue;
        if (c[k]) n++;
        else if (!s.rests[k] && k !== today) break;
      }
    } else if (h.type === "every") {
      let next = today;
      for (const k of Object.keys(c).filter(k => k <= today).sort().reverse()) {
        const gap = diff(k, next) - restsBetween(s, k, next);
        if (gap > h.every) break;
        n++; next = k;
      }
    } else {
      const weekly = h.type === "week";
      let from = weekly ? weekStart(today) : monthStart(today), current = true;
      for (;;) {
        const to = weekly ? add(from, 6) : add(nextMonth(from), -1);
        if (to < first) break;
        const rested = weekly && Object.keys(s.rests).some(k => k >= from && k <= to);
        if (count(s, h, from, to) >= h.times) n++;
        else if (!current && !rested && from >= first) break;
        current = false;
        from = weekly ? add(from, -7) : monthStart(add(from, -1));
      }
    }
    return n;
  }

  const unit = h => (h.type === "week" ? "wk" : h.type === "month" ? "mo" : "×");

  // What the Today screen needs to know about one habit
  function status(s, h, today) {
    const done = !!checksOf(s, h)[today];
    if (isFixed(h)) return { done, due: onDay(h, today) || done };
    if (h.type === "every") {
      const prev = Object.keys(checksOf(s, h)).filter(k => k < today).sort().pop();
      return { done, due: done || !prev || diff(prev, today) >= h.every };
    }
    const weekly = h.type === "week";
    const from = weekly ? weekStart(today) : monthStart(today);
    const to = weekly ? add(from, 6) : add(nextMonth(from), -1);
    const got = count(s, h, from, to), left = diff(today, to) + 1;
    // flexible habits only become "due" once there are no spare days left
    return { done, due: done || h.times - got >= left, got };
  }

  const percent = (s, h, month, today) => rate(s, h, monthStart(month), add(nextMonth(month), -1), today);

  function rate(s, h, from, to, today) {
    const first = start(s, h);
    if (from < first) from = first;
    if (to > today) to = today;
    if (from > to) return null;
    const c = checksOf(s, h);
    let done = 0, want = 0;
    if (isFixed(h)) {
      for (let k = from; k <= to; k = add(k, 1)) {
        if (!onDay(h, k) || (s.rests[k] && !c[k]) || (k === today && !c[k])) continue;
        want++; if (c[k]) done++;
      }
    } else {
      const days = diff(from, to) + 1;
      done = count(s, h, from, to);
      want = h.type === "week" ? Math.max(1, Math.round(h.times * days / 7))
           : h.type === "every" ? Math.ceil(days / h.every) : h.times;
    }
    return want ? Math.min(100, Math.round(done / want * 100)) : null;
  }

  // share of the habits due on one day that were done
  function dayScore(s, k) {
    if (s.rests[k]) return { rest: true };
    let done = 0, due = 0;
    for (const h of s.habits) {
      if (start(s, h) > k) continue;
      const st = status(s, h, k);
      if (st.due) { due++; if (st.done) done++; }
    }
    return due ? { done, due } : null;
  }

  return { rate, dayScore, start, key, date, add, diff, wd, weekStart, monthStart, daysInMonth, nextMonth, streak, status, percent, onDay, unit };
})();
if (typeof module !== "undefined") module.exports = L;
