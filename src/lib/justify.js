// Justified rows (Google Photos style): equal height per row, aspect ratios kept.
const ratio = (m) => (m.width && m.height ? Math.min(Math.max(m.width / m.height, 0.4), 3) : 1);

export function justify(items, width, targetH, gap = 4) {
  const rows = [];
  let row = [];
  let sum = 0;
  let y = 0;
  const push = (h) => {
    let x = 0;
    const tiles = row.map(({ item, ar }) => {
      const t = { item, x, w: ar * h };
      x += ar * h + gap;
      return t;
    });
    rows.push({ y, h, tiles });
    y += h + gap;
    row = [];
    sum = 0;
  };
  for (const item of items) {
    const ar = ratio(item);
    row.push({ item, ar });
    sum += ar;
    if (sum * targetH + gap * (row.length - 1) >= width) push((width - gap * (row.length - 1)) / sum);
  }
  if (row.length) push(Math.min(targetH, (width - gap * (row.length - 1)) / sum));
  return { rows, height: Math.max(0, y - gap) };
}

export function estimateRows(count, width, targetH, gap = 4) {
  const perRow = Math.max(1, Math.round(width / (targetH * 1.3 + gap)));
  return { perRow, rows: Math.ceil(count / perRow) };
}

export function estimateHeight(count, width, targetH, gap = 4) {
  const { rows } = estimateRows(count, width, targetH, gap);
  return Math.max(0, rows * (targetH + gap) - gap);
}