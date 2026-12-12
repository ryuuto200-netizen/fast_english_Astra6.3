let audio;
export function chime(result) {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume().catch(() => {});
    const ok = result === 'correct';
    for (const [j, hz] of (ok ? [659, 988] : [330, 247]).entries()) {
      const osc = audio.createOscillator(),
        gain = audio.createGain(),
        at = audio.currentTime + j * 0.095;
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.065, at + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.24);
      osc.connect(gain).connect(audio.destination);
      osc.start(at);
      osc.stop(at + 0.25);
    }
  } catch {} // Sound must never interrupt grading.
}

export function printRange(rows) {
  if (!rows.length) throw Error('印刷する問題がありません。');
  const page = document.createElement('section');
  page.id = 'print';
  const h = document.createElement('h1');
  h.textContent = 'Astra　学習リスト　' + rows.length + '問';
  page.append(h);
  for (const x of rows) {
    const row = document.createElement('div');
    for (const text of ['□  Unit ' + x.unit, x.english, x.japanese]) {
      const cell = document.createElement('span');
      cell.textContent = text;
      row.append(cell);
    }
    page.append(row);
  }
  document.querySelector('#print')?.remove();
  document.body.append(page);
  window.addEventListener('afterprint', () => page.remove(), { once: true });
  window.print();
}

export function calendar(time) {
  const now = new Date(),
    start = new Date();
  const [h, m] = time.split(':').map(Number);
  start.setHours(h, m, 0, 0);
  if (start <= now) start.setDate(start.getDate() + 1);
  const stamp = (d) =>
    d
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d+Z/, 'Z');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Astra//Study//JA',
    'BEGIN:VEVENT',
    'UID:' + crypto.randomUUID() + '@astra',
    'DTSTAMP:' + stamp(now),
    'DTSTART:' + stamp(start),
    'DURATION:PT10M',
    'RRULE:FREQ=DAILY',
    'SUMMARY:Astra 英語の復習',
    'URL:' + location.href.split('#')[0],
    'BEGIN:VALARM',
    'TRIGGER:PT0S',
    'ACTION:DISPLAY',
    'DESCRIPTION:Astra 英語の復習',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ];
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' }));
  a.download = 'astra.ics';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

export function mergeRecords(current, incoming) {
  function union(a, b, fields) {
    const map = new Map();
    for (const entry of [...b, ...a]) map.set(JSON.stringify(fields.map((k) => entry[k])), entry);
    return [...map.values()].sort((x, y) => x.time - y.time);
  }
  return {
    ...current,
    attempts: union(current.attempts, incoming.attempts, ['id', 'time', 'ms', 'outcome']),
    sessions: union(current.sessions, incoming.sessions, ['time', 'total', 'ms', 'correct']),
    favorites: [...new Set([...current.favorites, ...incoming.favorites])],
    notes: { ...incoming.notes, ...current.notes },
  };
}
