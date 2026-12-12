// Empty selection is the app's persistent shorthand for every Unit.
export function spanText(numbers) {
  const a = [...new Set(numbers)].sort((x, y) => x - y);
  const spans = [];
  for (let j = 0; j < a.length; j++) {
    const start = a[j];
    while (a[j + 1] === a[j] + 1) j++;
    spans.push(start === a[j] ? String(start) : start + '〜' + a[j]);
  }
  return spans.join('、');
}

export function rangeLabel(selected, units) {
  const all = !selected.length || selected.length === units.length;
  const numbers = all ? units.map((u) => u.unit) : selected;
  const text = spanText(numbers);
  return text.length <= 7
    ? 'Unit ' + text
    : all
      ? '全' + units.length + ' Unit'
      : numbers.length + ' Unit 選択';
}

export function makePicker(units, current) {
  const ids = units.map((u) => u.unit).sort((a, b) => a - b);
  const selected = new Set(current.filter((n) => ids.includes(n)));
  let first = null;
  return {
    selected,
    get first() {
      return first;
    },
    toggle(n, range = false) {
      if (!ids.includes(n)) return;
      if (!range) {
        first = null;
        if (selected.size === ids.length) selected.clear();
        if (selected.has(n)) selected.delete(n);
        else selected.add(n);
      } else if (first === null) {
        first = n;
      } else {
        const a = Math.min(first, n),
          b = Math.max(first, n);
        selected.clear();
        for (const id of ids) if (id >= a && id <= b) selected.add(id);
        first = null;
      }
    },
    reset() {
      first = null;
      selected.clear();
    },
    cancelRange() {
      first = null;
    },
    value() {
      return selected.size === ids.length ? [] : ids.filter((n) => selected.has(n));
    },
  };
}
