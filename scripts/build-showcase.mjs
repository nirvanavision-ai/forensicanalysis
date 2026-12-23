/**
 * Builds the Subtext showcase site into one self-contained file: showcase/index.html.
 *
 *   npm run showcase
 *
 * 1. Exports what the page shows (both fictional demos, the decoder, triad checks, playbook and
 *    the 97 concept cards) from the app's own data in src/, so every quote, label and confidence
 *    word on the site matches the app. The export is saved as showcase/src/data.json.
 * 2. Inlines that data, the screenshots in showcase/src/screens/ and the app's fonts into the
 *    page templates in showcase/src/ (head.html, body.html, script.html).
 *
 * The result loads nothing from the internet and stores nothing. It is not part of the app's
 * build (`npm run build`), so it does not change what forcecuddle.com serves.
 */
import { runnerImport } from 'vite';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = (...p) => resolve(root, 'showcase/src', ...p);
const load = (path) => runnerImport(resolve(root, path), { root, configFile: false, logLevel: 'error' }).then((r) => r.module);

const [{ demoCase }, { TAG_LABEL, CORE_QUESTIONS }, { CONCEPTS, EVIDENCE_KIND_LABEL }] = await Promise.all([
  load('src/data/demos/index.ts'),
  load('src/lib/taxonomy.ts'),
  load('src/data/knowledgeBase.ts'),
]);

const ev = (list) => (list ?? []).map((x) => [x.turn, x.quote ?? '']);
function demo(key) {
  const c = demoCase(key);
  const a = c.analysis;
  return {
    title: c.title,
    turns: c.transcript.turns.map((t) => [t.id, t.speaker, t.timestamp, t.text]),
    central: a.central_finding,
    core: a.core_questions.map((q) => [q.question, q.answer, q.confidence]),
    findings: a.findings.map((f) => ({ id: f.id, t: f.title, s: f.statement, b: f.basis, c: f.confidence, ev: ev(f.evidence) })),
    ann: a.annotations.map((x) => ({ turn: x.turn, q: x.quote, tag: x.tag, obs: x.observation, mech: x.mechanism, int: x.interpretation, alt: x.alternative, lim: x.limitation, c: x.confidence })),
    timeline: a.timeline.map((x) => [x.turn, x.kind, x.label]),
    edges: a.relationship.edges.map((x) => ({ f: x.from, t: x.to, k: x.kind, n: x.note, c: x.confidence, ev: ev(x.evidence) })),
    agreements: a.relationship.agreements.map((x) => ({ scope: x.scope, p: x.parties, t: x.text, st: x.status })),
    triad: (a.relationship.triad_checks ?? []).map((x) => ({ k: x.check, st: x.status, x: x.explanation })),
    flags: a.flags.map((x) => ({ p: x.polarity, t: x.title, x: x.explanation, by: x.by, c: x.confidence, ev: ev(x.evidence) })),
    reform: a.reformulations,
    playbook: a.playbook.map((p) => ({ g: p.goal, ap: p.approach, f: p.finding, s: p.script, fu: p.follow_up, br: p.branches, stop: p.stop_condition })),
    unknowns: a.unknowns,
    decoder: a.decoder.map((d) => ({ turn: d.turn, q: d.quote, s: d.speaker, mv: d.move, does: d.what_it_does, un: d.what_it_leaves_unanswered, fair: d.fairer_reading, c: d.confidence })),
  };
}

const data = {
  throuple: demo('throuple'),
  couple: demo('couple'),
  tags: TAG_LABEL,
  core: CORE_QUESTIONS,
  kinds: EVIDENCE_KIND_LABEL,
  kb: CONCEPTS.map((x) => ({ id: x.id, t: x.title, d: x.domain, k: x.kind, def: x.definition, lim: x.limitations })),
};
writeFileSync(src('data.json'), JSON.stringify(data, null, 1) + '\n');

const b64 = (path) => readFileSync(path).toString('base64');
const font = (pkg, file) => b64(resolve(root, 'node_modules/@fontsource-variable', pkg, 'files', file));
const values = {
  FONT_LITERATA: font('literata', 'literata-latin-opsz-normal.woff2'),
  FONT_LITERATA_ITALIC: font('literata', 'literata-latin-opsz-italic.woff2'),
  FONT_ATKINSON: font('atkinson-hyperlegible-next', 'atkinson-hyperlegible-next-latin-wght-normal.woff2'),
  SCREEN_BRIEFING: b64(src('screens/briefing.webp')),
  SCREEN_INSPECTOR: b64(src('screens/inspector.webp')),
  SCREEN_KB: b64(src('screens/kb.webp')),
  SCREEN_AUDIT: b64(src('screens/audit.webp')),
  SCREEN_PLAYBOOK: b64(src('screens/playbook.webp')),
  SCREEN_PHONE: b64(src('screens/phone.webp')),
  // Inside a <script>, so "</" must not appear literally.
  DATA: JSON.stringify(data).replaceAll('</', '<\\/'),
};

let html = ['head.html', 'body.html', 'script.html'].map((f) => readFileSync(src(f), 'utf8')).join('');
for (const [key, value] of Object.entries(values)) {
  const token = `{{${key}}}`;
  if (!html.includes(token)) throw new Error(`Template is missing ${token}`);
  html = html.replaceAll(token, () => value);
}
const left = html.match(/\{\{[A-Z_]+\}\}/);
if (left) throw new Error(`Unfilled placeholder ${left[0]}`);

writeFileSync(resolve(root, 'showcase/index.html'), html);
console.log(`showcase/index.html written (${Math.round(Buffer.byteLength(html) / 1024)} KB)`);
