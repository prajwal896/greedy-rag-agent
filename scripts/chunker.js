/**
 * Turns the knowledge-base text into retrieval chunks.
 * - Detects numbered headings ("3. Destinations", "3.1 Pattaya, Thailand")
 * - Every chunk is prefixed with its breadcrumb so it is self-explanatory
 * - Long sections are packed line-by-line into ~MAX chars with a 1-line overlap
 */
const MAX = 1300;
const MIN = 200;

export function chunkText(raw) {
  const lines = raw.replace(/\f/g, '\n').split(/\r?\n/).map((l) => l.trim());
  const sections = [];
  const topTitle = {};
  let top = 0;
  let cur = { id: '0', title: 'Introduction', lines: [] };

  for (const line of lines) {
    if (!line) continue;
    const m = line.match(/^(\d+)\.\s+([A-Z].{2,100})$/) || line.match(/^(\d+\.\d+(?:\.\d+)?)\s+([A-Z].{2,120})$/);
    let isHeading = false;
    if (m) {
      const id = m[1];
      if (!id.includes('.') || /^\d+\.$/.test(id)) {
        isHeading = Number(id) === top + 1;                 // next top-level section
      } else {
        isHeading = Number(id.split('.')[0]) === top;       // subsection of current section
      }
    }
    if (isHeading) {
      if (cur.lines.length) sections.push(cur);
      const id = m[1].replace(/\.$/, '');
      if (!id.includes('.')) { top = Number(id); topTitle[id] = m[2].trim(); }
      cur = { id, title: m[2].trim(), lines: [] };
    } else {
      cur.lines.push(line);
    }
  }
  if (cur.lines.length) sections.push(cur);

  // breadcrumb: top-level title + subsection title
  const chunks = [];
  for (const s of sections) {
    const parent = topTitle[s.id.split('.')[0]];
    const crumb = s.id.includes('.') && parent ? `${parent} › ${s.id} ${s.title}` : `${s.id} ${s.title}`;
    let buf = [];
    let len = 0;
    const flush = () => {
      if (!buf.length) return;
      chunks.push({ section: crumb, text: `${crumb}\n${buf.join('\n')}` });
    };
    for (const line of s.lines) {
      if (len + line.length > MAX && len >= MIN) {
        flush();
        buf = [buf[buf.length - 1]];       // 1-line overlap
        len = buf[0].length;
      }
      buf.push(line);
      len += line.length + 1;
    }
    flush();
  }
  return chunks.filter((c) => c.text.length > 60);
}
