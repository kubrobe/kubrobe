// Progress, kept on this device only: one record per day, {tasks:{pron:{t:time,on:true,note}}}, plus small boxes for cards, mistakes, coins and games.
const Store = (() => {
  const KEY = 'korean-street:days', BOX = 'korean-street:box:', days = {}, boxes = {};
  let onChange = () => {};
  const read = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  Object.assign(days, read(KEY));
  const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const today = () => ymd(new Date());
  const day = k => days[k] ||= { tasks: {} };
  const keep = () => write(KEY, days);
  function set(task, on, note) { const k = today(); day(k).tasks[task] = { t: Date.now(), on, ...(note ? { note } : {}) }; keep(); onChange(); }
  const isDone = (task, k = today()) => !!days[k]?.tasks[task]?.on;
  const box = name => boxes[name] ||= (() => {
    const items = read(BOX + name);
    return { items, all: () => items, set(id, v) { items[id] = { ...v, t: Date.now() }; write(BOX + name, items); } };
  })();
  // the first day here is the first day of the course
  const start = (() => { const k = 'korean-street:start'; let d; try { d = localStorage.getItem(k); if (!d) localStorage.setItem(k, d = today()); } catch {} return d || today(); })();
  // a weekly recording: only its details are in the box, the sound sits beside them on this device
  const sound = async id => await Voice.kept('voice:' + id) || null;
  return { days: () => days, start, sound, set, isDone, today, ymd, box, note: t => days[today()]?.tasks[t]?.note, count: k => Object.values(days[k]?.tasks || {}).filter(t => t.on).length, listen: f => { onChange = f; } };
})();
