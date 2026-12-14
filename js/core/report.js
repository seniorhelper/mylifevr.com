// Life Report: shown at the end of a run. Meters, stars per task, facts learned, Life Match traits,
// and the stamp written to the Passport. Then back to the Hall of Lives (or live it again).
import { METER_INFO, UI } from './ui.js';
import { lifeMatch } from '../lives/registry.js';
import { ABORT } from './ui.js';

const TRAIT_LABEL = { hands: 'Hands-on', people: 'People', focus: 'Focus', calm: 'Calm under pressure' };

export class Report {
  constructor(app) { this.app = app; this.last = null; }

  /** Build the report data (pure; also used by QA). */
  compose(meta, built, result) {
    const st = result.state, rep = (built && built.report) || {};
    const first = String(meta.first || meta.person || 'Your').split(' ')[0];
    let closing = rep.closing;
    if (typeof closing === 'function') { try { closing = closing(st); } catch (e) { this.app.reportError(e, 'report closing'); closing = ''; } }
    let title = rep.title;
    if (typeof title === 'function') { try { title = title(st); } catch { title = ''; } }
    const traits = st.traits, tmax = Math.max(1e-6, ...Object.values(traits));
    return {
      title: String(title || `${first}'s two days`),
      closing: String(closing || ''),
      stars: result.stars, score: result.score,
      meters: Object.assign({}, st.meters),
      tasks: st.tasks.map(t => ({ label: String(t.title), stars: t.stars })),
      facts: st.facts.map(f => String(f.title)),
      traits: Object.keys(TRAIT_LABEL).map(k => ({ id: k, label: TRAIT_LABEL[k], value: traits[k] / tmax })),
      hasTraits: Object.values(traits).some(v => v > 0),
      error: result.error
    };
  }

  /** Show the report. Returns 'hub' or 'again'. Writes the Passport stamp first. */
  async show(meta, built, result) {
    const app = this.app, ui = app.ui, data = this.compose(meta, built, result);
    this.last = data;
    if (!result.error) {
      app.save.stamp(meta.id, { score: result.score, stars: result.stars, choices: result.state.choices, learned: result.state.learned, traits: result.state.traits });
    }
    ui.setAccent(meta.accent);
    ui.prompt(null); ui.toast(null);
    const pages = [];
    // page 1: how it went
    pages.push([
      { t: 'tag', text: 'LIFE REPORT', gap: 10 },
      { t: 'title', text: data.title, gap: 6 },
      { t: 'stars', value: data.stars, size: 34, gap: 10 },
      data.error ? { t: 'text', text: 'This life stopped early because part of it is still being built. Your progress so far is shown here.', size: UI.small, soft: true, gap: 12 } : null,
      data.closing ? { t: 'text', text: data.closing, italic: true, gap: 16 } : null,
      { t: 'meters', meters: data.meters, gap: 18 }
    ]);
    // page 2: tasks and facts
    const p2 = [{ t: 'title', text: 'What you did', size: 44, gap: 10 }];
    if (data.tasks.length) p2.push({ t: 'starRows', rows: data.tasks.slice(0, 8), gap: 14 });
    else p2.push({ t: 'text', text: 'No tasks this time.', soft: true, gap: 14 });
    if (data.facts.length) {
      p2.push({ t: 'title', text: `What you learned (${data.facts.length})`, size: 44, gap: 8 });
      p2.push({ t: 'text', text: data.facts.slice(0, 6).map(f => '•  ' + f).join('\n') + (data.facts.length > 6 ? `\n…and ${data.facts.length - 6} more` : ''), size: UI.small + 2, gap: 14 });
    }
    pages.push(p2);
    // page 3: life match + stamp
    const p3 = [{ t: 'title', text: 'What this life showed about you', size: 44, gap: 12 }];
    if (data.hasTraits) p3.push({ t: 'bars', rows: data.traits.map(t => ({ label: t.label, value: t.value, color: '#6b7f92' })), labelW: 380, gap: 16 });
    const match = lifeMatch(app.save.data.traits).slice(0, 2);
    if (match.length) p3.push({ t: 'text', text: 'Lives that fit you so far: ' + match.map(m => m.life.name).join(' and ') + '.', gap: 14 });
    if (!result.error) p3.push({ t: 'text', text: `A ${meta.name} stamp was added to your Passport.`, weight: 650, color: '#2f6a43', size: 40, gap: 16 });
    pages.push(p3);

    let i = 0, answer = 'hub';
    for (;;) {
      const last = i === pages.length - 1;
      const foot = last
        ? { t: 'footer', note: `${i + 1} of ${pages.length}`, items: [{ id: 'again', label: 'Live it again' }, { id: 'hub', label: 'Hall of Lives', primary: true }] }
        : { t: 'footer', note: `${i + 1} of ${pages.length}`, items: [...(i > 0 ? [{ id: 'back', label: 'Back' }] : []), { id: 'next', label: 'Next', primary: true }] };
      const r = await ui.modal({ type: 'report', blocks: pages[i].filter(Boolean).concat([foot]), primary: last ? 'hub' : 'next', secondary: last ? 'hub' : 'next', width: 1.25 });
      if (r === ABORT) { answer = 'hub'; break; }
      if (r === 'next') { i++; continue; }
      if (r === 'back') { i = Math.max(0, i - 1); continue; }
      answer = r === 'again' ? 'again' : 'hub';
      break;
    }
    ui.setAccent(UI.accent);
    return answer;
  }
}
export { METER_INFO };
