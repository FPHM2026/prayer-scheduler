/* FPHM Scheduler - step-by-step session notes ("Prayer steps").
   Shared by the admin Scheduler (index.html, preview/index.html, demo) and
   My FPHM (portal/index.html), like formConfig.js / formEngine.js.

   A Session Notes form can hold one question of type "steps". Its answer is
   an array of steps, added one at a time through the session:
     { cat:'inner'|'physical'|'other', entries:[{ seq, a:{qid:value} }], notes }
     { cat:'deliverance', deliv:{ <test answers by qid, incl. respond>,
         spirits:[{ <answers by qid, incl. name, ground, deal, removed>,
                    ih:[{ seq, a }], ihDone }] }, notes }
   What each prayer type asks is set in Settings > Session Notes > Prayer
   types and saved in the session form's schema as PRAYER_TYPES, so every
   saved note carries the version it was written with.

   Fixed, never renamed (the prayer-type report reads them, see
   notesReceived() in the apps): the cat ids above, and the deliverance
   question ids respond, name, ground, deal, removed, plus ih. Those
   questions are "locked" in the editor: wording can change, nothing else. */
(function(){
  'use strict';

  const YN = 'yesno';
  const q = (id, label, type, extra) => Object.assign({ id, label, type }, extra || {});
  const EFFECT = () => q('effect', 'Was there an effect?', 'choice', { options:['Yes','Some','No','Not sure'], short:'Effect' });
  const COMMON = () => [ q('details', 'Details', 'text'), EFFECT() ];
  const seq = (name, questions) => ({ name, questions: questions || [] });

  const DEFAULT_TYPES = [
    { id:'inner', name:'Inner healing', hint:'Wounds, memories, lies believed', kind:'sequences',
      sequences: [
        seq('Forgiveness', [ q('blessing', 'Blessing?', YN) ]),
        seq('Healing a memory', [
          q('how', 'How?', 'checks', { options:['Presenting Jesus','Listening prayer'] }),
          q('pjSaw', 'Presenting Jesus: saw Jesus?', YN, { showIf:{ id:'how', is:'Presenting Jesus' }, short:'Saw Jesus' }),
          q('pjHeard', 'Presenting Jesus: heard Jesus?', YN, { showIf:{ id:'how', is:'Presenting Jesus' }, short:'Heard Jesus (PJ)' }),
          q('lpHeard', 'Listening prayer: heard Jesus?', YN, { showIf:{ id:'how', is:'Listening prayer' }, short:'Heard Jesus (LP)' }),
          q('lpDetails', 'Listening prayer details', 'text', { showIf:{ id:'how', is:'Listening prayer' }, short:'Listening prayer' })
        ]),
        seq('Breaking agreements with lies'),
        seq('Breaking agreement with pronouncements'),
        seq('Breaking agreement with self-pronouncements'),
        seq('Breaking agreement with inner vows'),
        seq('Breaking a curse'),
        seq('Breaking a soul-tie'),
        seq('Repentance'),
        seq('Grief'),
        seq('Generational healing')
      ],
      common: COMMON() },
    { id:'physical', name:'Physical healing', hint:'Body, illness, pain', kind:'sequences', oneSequence:true,
      sequences: [ seq('Prayer for healing'), seq('Speaking to the body'), seq('Forgiveness'), seq('Listening prayer') ],
      common: [ EFFECT() ] },
    { id:'deliverance', name:'Deliverance', hint:'Spiritual oppression', kind:'deliverance', groundType:'inner',
      testQuestions: [
        q('test', 'Did you test for spirits?', 'choice', { options:['Yes','Addressed by name'], required:true, short:'Tested for spirits' }),
        q('testHow', 'How?', 'checks', { options:["Reimer ?'s",'HS prompt'], showIf:{ id:'test', is:'Yes' } }),
        q('testName', 'Name', 'text', { showIf:{ id:'test', is:'Addressed by name' } }),
        q('respond', 'Did evil spirits respond?', YN, { required:true, locked:true, short:'Evil spirits responded' })
      ],
      spiritQuestions: [
        q('name', 'Spirit name', 'text', { locked:true }),
        q('underlings', 'Underlings?', YN, { short:'Underlings' }),
        q('howMany', 'How many?', 'text', { showIf:{ id:'underlings', is:'Yes' }, placeholder:'A number, or something like "Many"' }),
        q('leader', 'Leader directly above?', YN, { short:'Leader' }),
        q('leaderName', "Leader's name", 'text', { showIf:{ id:'leader', is:'Yes' } }),
        q('func', 'Function?', 'text', { short:'Function' }),
        q('ground', 'Ground?', YN, { locked:true, short:'Ground' }),
        q('groundWhy', 'What ground?', 'checks', { options:['Unforgiveness','Sin','Trauma','Secret','Other'], showIf:{ id:'ground', is:'Yes' } }),
        q('groundDetails', 'Details', 'text', { showIf:{ id:'ground', is:'Yes' } }),
        q('deal', 'Deal with the ground?', YN, { locked:true, showIf:{ id:'ground', is:'Yes' }, short:'Deal with the ground' }),
        q('dealDetails', 'Details', 'text', { showIf:{ id:'deal', is:'No' }, placeholder:'For example, the leader decided to end the session' }),
        q('removed', 'Removed?', YN, { locked:true, short:'Removed' }),
        q('manif', 'Was there manifestations?', YN, { short:'Manifestations' }),
        q('manifDetails', 'Details', 'text', { showIf:{ id:'manif', is:'Yes' } })
      ] },
    { id:'other', name:'Other', hint:'Anything else', kind:'sequences', oneSequence:true,
      sequences: [ seq('Blessing'), seq('Impartation'), seq('Listening prayer') ],
      common: [ EFFECT() ] }
  ];
  const LOCKED_IDS = { test: ['respond'], spirit: ['name','ground','deal','removed'] };
  const RESERVED_IDS = ['spirits','ih','ihDone','seq','a','cat','notes'];
  const Q_TYPES = [
    { id:'yesno', label:'Yes / No' },
    { id:'choice', label:'One choice' },
    { id:'checks', label:'Tick boxes' },
    { id:'text', label:'Short text' },
    { id:'textarea', label:'Long text' },
    { id:'number', label:'Number' }
  ];

  const clone = o => JSON.parse(JSON.stringify(o));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const blank = v => v===undefined || v===null || v==='' || (Array.isArray(v) && !v.length);
  const optsOf = x => x.type===YN ? ['Yes','No'] : (x.options || []);

  // The prayer types a form uses: its own PRAYER_TYPES, else the defaults.
  // Missing fixed types are filled from the defaults so the four always exist.
  function typesOf(schema){
    const t = schema && Array.isArray(schema.PRAYER_TYPES) && schema.PRAYER_TYPES.length ? schema.PRAYER_TYPES : DEFAULT_TYPES;
    return DEFAULT_TYPES.map(d => {
      const x = clone(t.find(y => y.id===d.id) || d);
      // Physical healing / Other: one sequence per step, as in the prototype.
      if(x.kind==='sequences' && x.oneSequence===undefined) x.oneSequence = !!d.oneSequence;
      return x;
    });
  }
  function hasSteps(schema){
    return !!(schema && (schema.SECTIONS||[]).some(s => (s.questions||[]).some(x => x.type==='steps')));
  }

  // ---- visibility ------------------------------------------------------
  function matches(v, is){ return Array.isArray(v) ? v.includes(is) : v===is; }
  // Questions shown for these answers, in order: a question with "showIf"
  // needs its parent shown and answered with that value.
  function visibleQs(list, a){
    const shown = new Set(), out = [];
    (list||[]).forEach(x => {
      if(x.showIf && x.showIf.id){
        if(!shown.has(x.showIf.id) || !matches(a[x.showIf.id], x.showIf.is)) return;
      }
      shown.add(x.id); out.push(x);
    });
    return out;
  }
  const typeById = (types, id) => types.find(t => t.id===id);
  const seqConf = (type, name) => (type.sequences||[]).find(s => s.name===name);
  function entryQs(type, entry){ const s = seqConf(type, entry.seq); return (s ? s.questions||[] : []).concat(type.common||[]); }

  // Deliverance spirit: questions up to and including "deal" follow showIf
  // only; the rest wait until the ground question is settled (Ground = No,
  // Deal = No, or the inner healing for the ground is finished).
  // "Did evil spirits respond?" appears once "Did you test for spirits?" is answered.
  function testVisible(type, d){
    const list = type.testQuestions || [];
    const vis = visibleQs(list, d);
    return list.some(x => x.id==='test') && blank(d.test) ? vis.filter(x => x.id!=='respond') : vis;
  }
  function spiritSettled(sp){ return sp.ground==='No' || sp.deal==='No' || (sp.deal==='Yes' && !!sp.ihDone); }
  function spiritVisible(type, sp){
    const list = type.spiritQuestions || [];
    const di = list.findIndex(x => x.id==='deal');
    const vis = visibleQs(list, sp);
    if(di<0 || spiritSettled(sp)) return vis;
    const after = new Set(list.slice(di+1).map(x => x.id));
    return vis.filter(x => !after.has(x.id));
  }

  // ---- cleaning + checks (what gets saved) -----------------------------
  function keepAnswers(qs, a){
    const out = {};
    qs.forEach(x => { if(!blank(a[x.id])) out[x.id] = typeof a[x.id]==='string' ? a[x.id].trim() : a[x.id]; });
    return out;
  }
  function cleanEntries(type, entries){
    return (entries||[]).filter(e => e && e.seq).map(e => ({ seq:e.seq, a: keepAnswers(visibleQs(entryQs(type, e), e.a||{}), e.a||{}) }));
  }
  function cleanStep(types, s){
    const type = typeById(types, s.cat);
    const notes = String(s.notes||'').trim();
    if(type.kind==='deliverance'){
      const d = s.deliv || {};
      const out = keepAnswers(testVisible(type, d), d);
      const ground = typeById(types, type.groundType||'inner');
      out.spirits = d.respond==='Yes' ? (d.spirits||[]).map(sp => {
        const o = keepAnswers(spiritVisible(type, sp), sp);
        o.ih = o.deal==='Yes' ? cleanEntries(ground, sp.ih) : [];
        return o;
      }).filter(o => Object.keys(o).some(k => k!=='ih') || o.ih.length) : [];
      return { cat:'deliverance', deliv: out, notes };
    }
    return { cat:s.cat, entries: cleanEntries(type, s.entries), notes };
  }
  function stepProblem(types, s){
    const type = typeById(types, s.cat);
    if(type.kind==='deliverance'){
      const d = s.deliv || {};
      const miss = testVisible(type, d).find(x => x.required && blank(d[x.id]));
      if(miss) return `Please answer "${miss.label}"`;
      if(d.respond==='Yes' && !(d.spirits||[]).some(sp => !blank(sp.name))) return 'Please name at least one spirit.';
      return '';
    }
    return (s.entries||[]).some(e => e.seq) ? '' : `Please choose at least one ${type.name.toLowerCase()} sequence.`;
  }

  // ---- read-only summary (same wording as the prototype) ---------------
  const shortOf = x => x.short || String(x.label||'').replace(/\?\s*$/, '');
  const valText = v => Array.isArray(v) ? v.join(', ') : String(v);
  // [{id, text}] "Label: value" for each answer, with a Yes followed by its
  // text / tick box follow-ups merged in: Underlings: 10, Ground: Trauma.
  function bitList(list, a, skip){
    const vis = visibleQs(list, a), used = new Set(skip || []), out = [];
    vis.forEach(x => {
      if(used.has(x.id) || blank(a[x.id])) return;
      let val = valText(a[x.id]);
      const kids = vis.filter(k => k.showIf && k.showIf.id===x.id && ['text','textarea','number','checks'].includes(k.type) && !blank(a[k.id]));
      kids.forEach(k => used.add(k.id));
      if(kids.length && (x.type===YN || x.type==='choice')) val = (val==='Yes' ? '' : val + ', ') + kids.map(k => valText(a[k.id])).join(', ');
      out.push({ id:x.id, text:`${shortOf(x)}: ${val}`, kids:kids.map(k=>k.id) });
    });
    return out;
  }
  const bits = (list, a, skip) => bitList(list, a, skip).map(b => b.text);
  const effectTag = v => blank(v) ? '' : ` <span class="ps-tag${v==='Yes' ? ' ps-yes' : ''}">Effect: ${esc(v)}</span>`;
  function entriesHtml(type, entries){
    return (entries||[]).filter(e => e.seq).map(e => {
      const a = e.a || {};
      const b = bits(entryQs(type, e), a, ['effect']);
      return `<li class="ps-ih"><b>${esc(e.seq)}</b>${effectTag(a.effect)}${b.length ? `<div class="ps-bits">${esc(b.join(' · '))}</div>` : ''}</li>`;
    }).join('');
  }
  // Spirit lines in Andrew's order (2026-12-08): Underlings, Function,
  // Leader, Ground, Manifestations, Removed; any added questions after.
  const SPIRIT_ORDER = ['underlings','func','leader','ground','deal','manif','removed'];
  function spiritBits(type, x){
    const list = bitList(type.spiritQuestions, x, ['name']);
    const rank = b => { const k = SPIRIT_ORDER.indexOf(b.id); return k<0 ? 100 : k; };
    return list.filter(b => b.id!=='deal' || x.deal==='No').sort((p, q2) => rank(p) - rank(q2)).map(b => {
      if(b.id==='deal') return 'Ground not dealt with' + (blank(x.dealDetails) ? '' : ': ' + x.dealDetails);
      return b.text;
    });
  }
  function testSummary(type, d){
    const list = type.testQuestions || [];
    let line = '';
    if(d.test==='Yes') line = 'Yes' + (Array.isArray(d.testHow) && d.testHow.length ? ` (${d.testHow.join(', ')})` : '');
    else if(!blank(d.test)) line = valText(d.test) + (blank(d.testName) ? '' : ': ' + d.testName);
    const other = bits(list, d, ['test','testHow','testName','respond']);
    return { line: line || '—', other };
  }
  function stepBodyHtml(types, s){
    const type = typeById(types, s.cat);
    if(!type) return '';
    if(type.kind==='deliverance'){
      const d = s.deliv || {};
      const sp = d.respond==='Yes' ? d.spirits||[] : [];
      const removed = sp.filter(x => x.removed==='Yes').length;
      const ground = typeById(types, type.groundType||'inner');
      const lines = sp.map(x => {
        const b = spiritBits(type, x);
        const ih = x.ground==='Yes' && x.deal==='Yes' ? entriesHtml(ground, x.ih) : '';
        return `<li><b>${esc(x.name || 'Unnamed spirit')}</b>${b.length ? `<div class="ps-bits">${esc(b.join(' · '))}</div>` : ''}
          ${ih ? `<div class="ps-sub">${esc(ground.name)} for the ground</div><ul class="ps-list">${ih}</ul>` : ''}</li>`;
      }).join('');
      const t = testSummary(type, d);
      return `<div class="ps-seq">Tested for spirits: ${esc(t.line)}</div>
        <div class="ps-detail">Evil spirits responded: <b>${esc(d.respond || '—')}</b>${sp.length ? ` · ${sp.length} spirit${sp.length>1?'s':''}, ${removed} removed` : ''}</div>
        ${t.other.length ? `<div class="ps-bits">${esc(t.other.join(' · '))}</div>` : ''}
        ${lines ? `<ul class="ps-list">${lines}</ul>` : ''}`;
    }
    if(type.oneSequence){
      return (s.entries||[]).filter(e => e.seq).map(e => {
        const a = e.a || {};
        const b = bits(entryQs(type, e), a, ['effect']);
        return `<div class="ps-seq">${esc(e.seq)}</div>${blank(a.effect) ? '' : `<div class="ps-detail">${effectTag(a.effect)}</div>`}${b.length ? `<div class="ps-bits">${esc(b.join(' · '))}</div>` : ''}`;
      }).join('');
    }
    const l = entriesHtml(type, s.entries);
    return l ? `<ul class="ps-list">${l}</ul>` : '';
  }
  function stepCardHtml(types, s, i, actions){
    const type = typeById(types, s.cat) || { name: s.cat };
    return `<div class="ps-step ps-cat-${esc(s.cat)}">
      <div class="ps-num" aria-hidden="true">${i+1}</div>
      <div class="ps-body"><div class="ps-catname">${esc(type.name)}</div>
        ${stepBodyHtml(types, s)}
        ${s.notes ? `<div class="ps-notes">${esc(s.notes)}</div>` : ''}
        ${actions || ''}</div></div>`;
  }
  // Read-only list of saved steps (formEngine.renderNotesHtml calls this).
  function readOnlyHtml(steps, schema){
    const types = typesOf(schema);
    const list = (Array.isArray(steps) ? steps : []).filter(s => s && typeById(types, s.cat));
    if(!list.length) return '';
    const totals = types.filter(t => list.some(s => s.cat===t.id))
      .map(t => `<span class="ps-tag">${esc(t.name)}: ${list.filter(s => s.cat===t.id).length}</span>`).join(' ');
    return `<div class="ps-wrap ps-readonly"><div class="ps-totals">${totals}</div>${list.map((s,i) => stepCardHtml(types, s, i, '')).join('')}</div>`;
  }

  // ---- filling in: one instance per Prayer steps question ---------------
  // The step list sits in the form; adding or editing a step opens its own
  // sheet over the notes, like the prototype (2026-12-09).
  function mount(host, opts){
    const types = opts.types;
    const steps = Array.isArray(opts.steps) ? opts.steps : [];
    const ask0 = opts.confirm || (m => Promise.resolve(window.confirm(m)));
    // The app's own confirm box must show above the step sheet.
    async function ask(m){
      const before = new Set(document.querySelectorAll('.modal-bg.open'));
      const pr = ask0(m);
      const raised = [...document.querySelectorAll('.modal-bg.open')].filter(x => !before.has(x));
      raised.forEach(x => x.style.zIndex = '70');
      asking++;
      try { return await pr; } finally { asking--; raised.forEach(x => x.style.zIndex = ''); }
    }
    let ed = null; // { index, draft, page:'cat'|'seq'|'form' }
    let err = '';
    let bg = null, sheet = null;

    const getp = path => path.split('.').reduce((o,k) => o==null ? o : o[k], ed.draft);
    const setp = (path, v) => { const ks = path.split('.'), last = ks.pop(); ks.reduce((o,k) => o[k], ed.draft)[last] = v; };
    function rerenderSheet(after, top){
      if(!sheet) return;
      const y = sheet.scrollTop;
      sheet.innerHTML = editorHtml();
      sheet.scrollTop = top ? 0 : y;
      if(after) after();
    }
    const changed = () => { if(opts.onChange) opts.onChange(steps); };

    // field builders -----------------------------------------------------
    function field(base, x, a){
      const p = base + x.id, cur = a[x.id];
      const lab = `<span class="ps-label">${esc(x.label)}</span>`;
      if(x.type===YN || x.type==='choice'){
        return `<div class="ps-field" data-q="${esc(x.id)}">${lab}<div class="ps-seg${optsOf(x).length>2?' ps-wide':''}" role="group" aria-label="${esc(x.label)}">${optsOf(x).map(o =>
          `<button type="button" aria-pressed="${cur===o}" data-act="set" data-p="${esc(p)}" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div></div>`;
      }
      if(x.type==='checks'){
        const arr = Array.isArray(cur) ? cur : [];
        return `<div class="ps-field" data-q="${esc(x.id)}">${lab}<div class="ps-pills" role="group" aria-label="${esc(x.label)}">${optsOf(x).map(o =>
          `<button type="button" aria-pressed="${arr.includes(o)}" data-act="tog" data-p="${esc(p)}" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div></div>`;
      }
      if(x.type==='textarea') return `<label class="ps-field" data-q="${esc(x.id)}">${lab}<textarea rows="2" data-b="${esc(p)}" placeholder="${esc(x.placeholder||'')}">${esc(cur||'')}</textarea></label>`;
      return `<label class="ps-field" data-q="${esc(x.id)}">${lab}<input type="${x.type==='number'?'number':'text'}" ${x.type==='number'?'inputmode="decimal"':''} data-b="${esc(p)}" value="${esc(cur ?? '')}" placeholder="${esc(x.placeholder||'')}"></label>`;
    }
    function entriesEditor(base, type, entries){
      return entries.map((e, j) => {
        const p = `${base}.${j}`;
        if(!e.seq){
          return `<div class="ps-entry"><div class="ps-entry-head"><b>Sequence ${j+1}: which one?</b>
              <button type="button" class="ps-link ps-danger" data-act="del" data-p="${esc(base)}" data-i="${j}" data-what="sequence">Remove</button></div>
            <div class="ps-pills">${(type.sequences||[]).map(s => `<button type="button" data-act="set" data-p="${esc(p)}.seq" data-v="${esc(s.name)}">${esc(s.name)}</button>`).join('')}</div>
            <label class="ps-field"><span class="ps-label">Or something else</span>
              <span class="ps-row"><input type="text" data-b="${esc(p)}.other" value="${esc(e.other||'')}" placeholder="Type the sequence name">
              <button type="button" class="ps-btn ps-secondary" data-act="useOther" data-p="${esc(p)}">Use</button></span></label></div>`;
        }
        const a = e.a || (e.a = {});
        return `<div class="ps-entry"><div class="ps-entry-head"><b>Sequence ${j+1}: ${esc(e.seq)}</b>
            <button type="button" class="ps-link" data-act="set" data-p="${esc(p)}.seq" data-v="">Change</button>
            <button type="button" class="ps-link ps-danger" data-act="del" data-p="${esc(base)}" data-i="${j}" data-what="sequence">Remove</button></div>
          ${visibleQs(entryQs(type, e), a).map(x => field(`${p}.a.`, x, a)).join('')}</div>`;
      }).join('') + `<button type="button" class="ps-btn ps-secondary ps-block" data-act="addEntry" data-p="${esc(base)}">+ Add ${entries.length ? 'another' : 'an'} ${esc(type.name.toLowerCase())} sequence</button>`;
    }
    function spiritCard(type, sp, i){
      const p = `deliv.spirits.${i}`;
      const ground = typeById(types, type.groundType||'inner');
      let f = '';
      spiritVisible(type, sp).forEach(x => {
        f += field(`${p}.`, x, sp);
        if(x.id==='deal' && sp.deal==='Yes'){
          const ih = sp.ih || (sp.ih = []);
          if(!sp.ihDone){
            f += `<div class="ps-ihpanel"><span class="ps-label ps-ihtitle">${esc(ground.name)} for the ground of ${esc(sp.name || 'this spirit')}</span>
              ${entriesEditor(`${p}.ih`, ground, ih)}
              <button type="button" class="ps-btn ps-return ps-block" data-act="return" data-i="${i}">Return to deliverance: ${esc(sp.name || 'this spirit')}</button></div>`;
          } else {
            const l = entriesHtml(ground, cleanEntries(ground, ih));
            f += `<div class="ps-ihpanel"><span class="ps-label ps-ihtitle">${esc(ground.name)} for the ground</span>
              <ul class="ps-list">${l || '<li>No sequences recorded</li>'}</ul>
              <button type="button" class="ps-link" data-act="set" data-p="${esc(p)}.ihDone" data-v="">Edit ${esc(ground.name.toLowerCase())}</button></div>`;
          }
        }
      });
      const n = ed.draft.deliv.spirits.length;
      return `<div class="ps-spirit" id="ps-sp-${i}"><div class="ps-entry-head"><b>Spirit ${i+1}${sp.name ? ': ' + esc(sp.name) : ''}</b>
        ${n>1 ? `<button type="button" class="ps-link ps-danger" data-act="del" data-p="deliv.spirits" data-i="${i}" data-what="spirit">Remove spirit</button>` : ''}</div>${f}</div>`;
    }
    const foot = () => `<label class="ps-field ps-gap"><span class="ps-label">Notes for this part of the session</span><textarea rows="2" data-b="notes" placeholder="Anything else from this part of the session">${esc(ed.draft.notes||'')}</textarea></label>
      ${err ? `<div class="ps-err" role="alert">${esc(err)}</div>` : ''}
      <div class="ps-foot"><button type="button" class="ps-btn ps-secondary" data-act="cancel">Cancel</button>
        <button type="button" class="ps-btn" data-act="commit">${ed.index===null ? 'Add this step' : 'Save step'}</button></div>`;
    function editorHtml(){
      const d = ed.draft, n = ed.index===null ? steps.length+1 : ed.index+1;
      const head = `<div class="ps-sheet-head"><h2 id="psSheetTitle">${ed.index===null ? 'Add step' : 'Edit step'} ${n}</h2>
        <button type="button" class="ps-link" data-act="cancel">Close</button></div>`;
      if(ed.page==='cat'){
        return `${head}<div class="ps-crumb">What kind of ministry is this step?</div>
          <div class="ps-cats">${types.map(t => `<button type="button" class="ps-choice ps-cat-${esc(t.id)}" data-act="cat" data-v="${esc(t.id)}"><b>${esc(t.name)}</b>${t.hint ? `<small>${esc(t.hint)}</small>` : ''}</button>`).join('')}</div>`;
      }
      const type = typeById(types, d.cat);
      const crumb = `<div class="ps-crumb ps-cat-${esc(d.cat)}"><span class="ps-catname">${esc(type.name)}</span> · <button type="button" class="ps-link ps-inline" data-act="changeCat">Change category</button></div>`;
      if(ed.page==='seq'){
        return `${head}<div class="ps-crumb ps-cat-${esc(d.cat)}"><span class="ps-catname">${esc(type.name)}</span> · Which sequence?</div>
          <div class="ps-seqlist">${(type.sequences||[]).map(s => `<button type="button" class="ps-choice ps-cat-${esc(d.cat)}" data-act="pickSeq" data-v="${esc(s.name)}"><b>${esc(s.name)}</b></button>`).join('')}
            <div class="ps-entry"><label class="ps-field" style="margin-top:0"><span class="ps-label">Something else</span>
              <span class="ps-row"><input type="text" data-b="entries.0.other" value="${esc((d.entries[0]||{}).other||'')}" placeholder="Type the sequence name">
              <button type="button" class="ps-btn ps-secondary" data-act="useOther" data-p="entries.0">Use</button></span></label></div></div>
          <div class="ps-foot"><button type="button" class="ps-btn ps-secondary" data-act="changeCat">Back</button></div>`;
      }
      let body = '';
      if(type.kind==='deliverance'){
        const dv = d.deliv;
        body = testVisible(type, dv).map(x => field('deliv.', x, dv)).join('');
        if(dv.respond==='Yes'){
          body += `<div class="ps-label ps-gap">Spirit inventory</div>${dv.spirits.map((sp,i) => spiritCard(type, sp, i)).join('')}
            <button type="button" class="ps-btn ps-secondary ps-block" data-act="addSpirit">+ Add spirit</button>`;
        }
        return head + crumb + body + foot();
      }
      if(type.oneSequence){
        const e = d.entries[0], a = e.a || (e.a = {});
        return `${head}<div class="ps-crumb ps-cat-${esc(d.cat)}"><span class="ps-catname">${esc(type.name)}</span> · <b>${esc(e.seq)}</b>
          <button type="button" class="ps-link ps-inline" data-act="toSeq">Change</button></div>
          ${visibleQs(entryQs(type, e), a).map(x => field('entries.0.a.', x, a)).join('')}` + foot();
      }
      return head + crumb + entriesEditor('entries', type, d.entries) + foot();
    }
    function render(){
      const actions = i => `<div class="ps-actions">
        <button type="button" class="ps-link" data-act="edit" data-i="${i}">Edit</button>
        ${i>0 ? `<button type="button" class="ps-link" data-act="move" data-i="${i}" data-d="-1">Move up</button>` : ''}
        ${i<steps.length-1 ? `<button type="button" class="ps-link" data-act="move" data-i="${i}" data-d="1">Move down</button>` : ''}
        <button type="button" class="ps-link ps-danger" data-act="remove" data-i="${i}">Remove</button></div>`;
      host.innerHTML = `<div class="ps-wrap">
        ${steps.length ? `<div class="ps-count">${steps.length} ${steps.length===1 ? 'step' : 'steps'}</div>` : ''}
        ${steps.length ? steps.map((s,i) => stepCardHtml(types, s, i, actions(i))).join('') : `<div class="ps-empty">No steps yet. Tap <b>Add step</b> each time you move into a new part of the session.</div>`}
        <button type="button" class="ps-btn ps-secondary ps-block" data-act="add">+ Add step</button></div>`;
    }
    function startDraft(cat){
      const t = typeById(types, cat);
      if(t.kind==='deliverance') return { cat, deliv:{ spirits:[] }, notes:'' };
      return { cat, entries:[{ seq:null, a:{} }], notes:'' };
    }
    let asking = 0;
    function onKey(e){ if(e.key==='Escape' && ed && !asking){ e.stopPropagation(); e.preventDefault(); closeSheet(); } }
    function openSheet(){
      if(!bg){
        bg = document.createElement('div');
        bg.className = 'ps-sheet-bg';
        bg.setAttribute('role','dialog'); bg.setAttribute('aria-modal','true'); bg.setAttribute('aria-labelledby','psSheetTitle');
        bg.innerHTML = '<div class="ps-sheet ps-wrap"></div>';
        sheet = bg.firstChild;
        bg.addEventListener('input', onInput);
        bg.addEventListener('click', onClick);
        document.body.appendChild(bg);
      }
      document.addEventListener('keydown', onKey, true);
      rerenderSheet(null, true);
      requestAnimationFrame(() => bg && bg.classList.add('open'));
      const t = sheet.querySelector('button'); if(t) t.focus({ preventScroll:true });
    }
    function closeSheet(){
      ed = null; err = '';
      document.removeEventListener('keydown', onKey, true);
      if(bg){ bg.remove(); bg = null; sheet = null; }
      const b = host.querySelector('[data-act="add"]'); if(b) b.focus({ preventScroll:true });
    }
    function onInput(e){
      const el = e.target.closest('[data-b]');
      if(el && ed) setp(el.dataset.b, el.value);
    }
    async function onClick(e){
      const b = e.target.closest('button[data-act]');
      if(!b) return;
      const act = b.dataset.act, p = b.dataset.p, i = +b.dataset.i;
      if(act==='add'){ ed = { index:null, page:'cat', draft:null }; err=''; return openSheet(); }
      if(act==='edit'){
        ed = { index:i, page:'form', draft: clone(steps[i]) }; err='';
        const d = ed.draft, t = typeById(types, d.cat);
        if(d.cat==='deliverance'){ d.deliv = d.deliv || { spirits:[] }; d.deliv.spirits = d.deliv.spirits || []; d.deliv.spirits.forEach(sp => { sp.ih = sp.ih||[]; if(sp.deal==='Yes') sp.ihDone = true; }); }
        else if(!(d.entries||[]).length){ d.entries = [{ seq:null, a:{} }]; if(t && t.oneSequence) ed.page = 'seq'; }
        return openSheet();
      }
      if(act==='move'){ const d = +b.dataset.d; [steps[i], steps[i+d]] = [steps[i+d], steps[i]]; changed(); return render(); }
      if(act==='remove'){ if(await ask(`Remove step ${i+1}?`)){ steps.splice(i,1); changed(); render(); } return; }
      if(!ed) return;
      if(act==='cancel') return closeSheet();
      if(act==='cat'){
        const v = b.dataset.v;
        if(!ed.draft || ed.draft.cat!==v) ed.draft = Object.assign(startDraft(v), { notes: ed.draft ? ed.draft.notes : '' });
        const t = typeById(types, v);
        ed.page = t.oneSequence && !ed.draft.entries[0].seq ? 'seq' : 'form'; err='';
        return rerenderSheet(null, true);
      }
      if(act==='changeCat'){ ed.page = 'cat'; return rerenderSheet(null, true); }
      if(act==='toSeq'){ ed.page = 'seq'; return rerenderSheet(null, true); }
      if(act==='pickSeq'){
        const e0 = ed.draft.entries[0];
        if(e0.seq!==b.dataset.v) e0.a = {};
        e0.seq = b.dataset.v; ed.page = 'form'; return rerenderSheet(null, true);
      }
      if(act==='set'){
        const v = b.dataset.v || null;
        setp(p, getp(p)===v && v!==null ? null : v);
        if(p==='deliv.respond' && v==='Yes' && !ed.draft.deliv.spirits.length) ed.draft.deliv.spirits.push({ ih:[] });
        const m = p.match(/^deliv\.spirits\.(\d+)\.deal$/);
        if(m){ const sp = ed.draft.deliv.spirits[+m[1]]; if(sp.deal==='Yes' && !(sp.ih||[]).length) sp.ih = [{ seq:null, a:{} }]; }
        return rerenderSheet();
      }
      if(act==='tog'){ const arr = Array.isArray(getp(p)) ? getp(p).slice() : []; const v = b.dataset.v, k = arr.indexOf(v); k<0 ? arr.push(v) : arr.splice(k,1); setp(p, arr); return rerenderSheet(); }
      if(act==='useOther'){
        const v = String(getp(p+'.other')||'').trim();
        if(!v) return;
        setp(p+'.seq', v);
        if(ed.page==='seq'){ setp(p+'.a', {}); ed.page = 'form'; return rerenderSheet(null, true); }
        return rerenderSheet();
      }
      if(act==='addEntry'){ getp(p).push({ seq:null, a:{} }); return rerenderSheet(); }
      if(act==='addSpirit'){ ed.draft.deliv.spirits.push({ ih:[] }); return rerenderSheet(); }
      if(act==='del'){ if(await ask(`Remove this ${b.dataset.what}?`)){ getp(p).splice(i,1); rerenderSheet(); } return; }
      if(act==='return'){
        ed.draft.deliv.spirits[i].ihDone = true;
        rerenderSheet(() => {
          const el = sheet.querySelector(`#ps-sp-${i} [data-q="removed"]`) || sheet.querySelector('#ps-sp-'+i);
          if(el){ el.scrollIntoView({ block:'center', behavior:'smooth' }); el.classList.add('ps-flash'); }
        });
        return;
      }
      if(act==='commit'){
        err = stepProblem(types, ed.draft);
        if(err) return rerenderSheet(() => { const x = sheet.querySelector('.ps-err'); if(x) x.scrollIntoView({ block:'center' }); });
        const s = cleanStep(types, ed.draft);
        if(ed.index===null) steps.push(s); else steps[ed.index] = s;
        closeSheet(); changed(); render();
      }
    }
    host.addEventListener('click', onClick);
    render();
    return { steps, isEditing: () => !!ed };
  }

  // ---- shared styles (both apps) ----------------------------------------
  const CSS = `
  .ps-wrap{--ps-inner:#6b4fa0;--ps-physical:#2e7d6b;--ps-deliverance:#aa5a3c;--ps-other:#5f6b7a;display:flex;flex-direction:column;gap:8px;}
  .ps-cat-inner{--ps-c:var(--ps-inner,#6b4fa0);} .ps-cat-physical{--ps-c:var(--ps-physical,#2e7d6b);}
  .ps-cat-deliverance{--ps-c:var(--ps-deliverance,#aa5a3c);} .ps-cat-other{--ps-c:var(--ps-other,#5f6b7a);}
  .ps-step{display:flex;gap:12px;background:#fff;border:1px solid var(--line,#e2d9c6);border-left:6px solid var(--ps-c,#999);border-radius:10px;padding:12px 16px;}
  .ps-num{flex:0 0 32px;height:32px;border-radius:50%;background:var(--ps-c,#999);color:#fff;font-weight:700;display:flex;align-items:center;justify-content:center;}
  .ps-body{flex:1;min-width:0;}
  .ps-catname{font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:var(--ps-c,#666);}
  .ps-line{font-weight:600;color:var(--navy,#474747);}
  .ps-bits{color:var(--muted,#636363);font-size:14px;}
  .ps-sub{margin-top:4px;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:var(--ps-inner,#6b4fa0);}
  .ps-list{margin:4px 0 0;padding-left:20px;}
  .ps-list li{margin-bottom:4px;}
  .ps-ih{list-style:none;margin-left:-16px;padding-left:8px;border-left:3px solid var(--ps-inner,#6b4fa0);}
  .ps-notes{white-space:pre-wrap;margin-top:4px;}
  .ps-actions{display:flex;flex-wrap:wrap;gap:0 8px;}
  .ps-empty{border:2px dashed var(--line,#e2d9c6);border-radius:10px;padding:16px;text-align:center;color:var(--muted,#636363);}
  .ps-link{background:none;border:none;color:var(--gold-dark,#8a4a30);text-decoration:underline;cursor:pointer;padding:8px 4px;min-height:44px;font:inherit;}
  .ps-link.ps-inline{min-height:0;padding:0;}
  .ps-danger{color:var(--danger,#c0392b);}
  .ps-btn{background:var(--primary,#f28a00);color:var(--on-primary,#1a1a1a);border:none;padding:12px 16px;border-radius:6px;font:inherit;font-weight:700;cursor:pointer;min-height:44px;}
  .ps-btn.ps-secondary{background:#fff;border:1px solid var(--navy,#474747);color:var(--navy,#474747);}
  .ps-btn.ps-block{width:100%;}
  .ps-btn.ps-return{background:var(--ps-inner,#6b4fa0);color:#fff;margin-top:8px;}
  .ps-editor{border:2px solid var(--ps-c,var(--line,#e2d9c6));border-radius:10px;padding:16px;background:#fff;}
  .ps-ed-head{font-size:18px;color:var(--navy,#474747);margin-bottom:4px;}
  .ps-crumb{color:var(--muted,#636363);font-size:14px;margin-bottom:8px;}
  .ps-cats{display:grid;grid-template-columns:1fr 1fr;gap:8px;}
  .ps-choice{display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;background:#fff;border:2px solid var(--line,#e2d9c6);border-left:6px solid var(--ps-c,#999);border-radius:10px;padding:12px 16px;cursor:pointer;min-height:64px;color:var(--navy,#474747);font:inherit;}
  .ps-choice b{font-size:17px;} .ps-choice small{color:var(--muted,#636363);font-size:13px;}
  .ps-field{display:flex;flex-direction:column;gap:4px;margin-top:12px;min-width:0;}
  .ps-label{font-size:14px;font-weight:600;color:var(--navy,#474747);}
  .ps-req{font-weight:500;color:var(--muted,#636363);font-size:12px;}
  .ps-gap{margin-top:16px;display:block;}
  .ps-field input,.ps-field textarea{width:100%;box-sizing:border-box;font:inherit;padding:8px 12px;border:1px solid var(--border,#9d8b67);border-radius:6px;min-height:44px;background:#fff;}
  .ps-row{display:flex;gap:8px;} .ps-row input{flex:1;}
  .ps-seg{display:flex;gap:8px;max-width:320px;} .ps-seg.ps-wide{max-width:none;flex-wrap:wrap;}
  .ps-seg button,.ps-pills button{flex:1 1 auto;min-height:44px;padding:8px 12px;border:1px solid var(--border,#9d8b67);background:#fff;border-radius:6px;color:var(--navy,#474747);cursor:pointer;font:inherit;}
  .ps-pills{display:flex;flex-wrap:wrap;gap:8px;margin-top:4px;}
  .ps-pills button{flex:0 1 auto;border-radius:22px;}
  .ps-seg button[aria-pressed="true"],.ps-pills button[aria-pressed="true"]{background:var(--navy,#474747);color:#fff;border-color:var(--navy,#474747);}
  .ps-pills button[aria-pressed="true"]::before{content:"\\2713  ";}
  .ps-entry{background:#fff;border:1px solid var(--line,#e2d9c6);border-radius:8px;padding:12px;margin:8px 0;}
  .ps-entry-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;} .ps-entry-head b{flex:1;color:var(--navy,#474747);}
  .ps-spirit{border:1px solid var(--line,#e2d9c6);border-left:4px solid var(--ps-deliverance,#aa5a3c);border-radius:8px;padding:12px;margin:8px 0;background:#fdfbf7;}
  .ps-ihpanel{border:1px solid var(--line,#e2d9c6);border-left:4px solid var(--ps-inner,#6b4fa0);border-radius:8px;padding:12px;margin-top:12px;background:#f7f4fb;}
  .ps-ihtitle{color:var(--ps-inner,#6b4fa0);}
  .ps-foot{display:flex;gap:8px;margin-top:16px;} .ps-foot .ps-btn{flex:1;}
  .ps-err{color:var(--danger,#c0392b);font-weight:600;margin-top:8px;}

  .ps-sheet-bg{position:fixed;inset:0;background:rgba(30,25,20,.45);display:flex;align-items:flex-end;justify-content:center;z-index:60;}
  .ps-sheet{background:#fff;width:100%;max-width:720px;max-height:92dvh;overflow:auto;border-radius:16px 16px 0 0;padding:16px 16px 24px;box-shadow:0 18px 50px rgba(35,28,20,.22);animation:psUp .22s ease;display:block;-webkit-overflow-scrolling:touch;}
  @keyframes psUp{from{transform:translateY(40px);opacity:.4;}to{transform:none;opacity:1;}}
  .ps-sheet-head{display:flex;align-items:center;gap:8px;margin-bottom:8px;}
  .ps-sheet-head h2{flex:1;font-size:20px;margin:0;font-family:'Playfair Display',Georgia,serif;color:var(--gold-dark,#8a4a30);}
  .ps-sheet .ps-crumb{margin-bottom:16px;}
  .ps-seqlist{display:flex;flex-direction:column;gap:8px;}
  .ps-seqlist .ps-choice{min-height:52px;flex-direction:row;align-items:center;}
  .ps-seq{font-size:18px;font-weight:600;color:var(--navy,#474747);}
  .ps-detail{font-size:14px;margin-top:4px;}
  .ps-tag{display:inline-block;padding:0 8px;border-radius:10px;background:var(--gold-tint,#f3e7e0);color:var(--gold-dark,#8a4a30);font-weight:600;font-size:13px;}
  .ps-tag.ps-yes{background:#e9f7ec;color:#2e7d32;}
  .ps-ih .ps-tag{margin-left:8px;}
  .ps-count{align-self:flex-end;color:var(--muted,#636363);font-size:14px;}
  .ps-totals{display:flex;flex-wrap:wrap;gap:4px;}
  .ps-totals:empty{display:none;}
  .ps-flash{animation:psFlash 1.6s ease;}
  @keyframes psFlash{0%,40%{background:#fff4d6;}100%{background:transparent;}}
  .ps-choice:hover{border-color:var(--ps-c,#999);background:#fdfbf7;}
    @media (max-width:480px){ .ps-cats{grid-template-columns:1fr;} .ps-step{padding:12px;} }
  `;
  function injectCss(){
    if(typeof document==='undefined' || document.getElementById('ps-css')) return;
    const st = document.createElement('style'); st.id = 'ps-css'; st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }
  injectCss();

  window.FPHMSteps = { DEFAULT_TYPES, LOCKED_IDS, RESERVED_IDS, Q_TYPES, typesOf, hasSteps, mount, readOnlyHtml,
    cleanStep, stepProblem, visibleQs, clone, esc };
})();

/* ---- Session notes page: a direct port of prototypes/session-steps (2026-12-09.4) ----
   Andrew: "Session notes to follow the exact same as the prototype." This is
   the prototype's own markup, CSS and code, run inside a shadow root so the
   app's styles can't change how it looks. The Prayer types (Settings >
   Session Notes > Prayer types) only supply the names, sequence lists,
   option lists and any added questions. Saved steps use the prototype's shape:
     { cat:'inner', ih:[{ seq, blessing, hmPJ, hmLP, pjSaw, pjHeard, lpHeard, lpDetails, details, effect, ... }], notes }
     { cat:'physical'|'other', seq, effect, notes }
     { cat:'deliverance', deliv:{ test, testChecks, testName, respond, spirits:[{ name, ..., ground, deal, ih, ihDone, removed, ... }] }, notes } */
(function(){
  'use strict';
  const S = window.FPHMSteps;
  if(!S) return;
  const PAGE_CSS = `
  .pg{
    --navy:#474747; --gold:#aa5a3c; --gold-dark:#8a4a30; --gold-tint:#f3e7e0;
    --primary:#f28a00; --primary-dark:#ce7500; --on-primary:#1a1a1a;
    --bg:#faf8f4; --card:#fff; --border:#9d8b67; --line:#e2d9c6;
    --text:#565656; --muted:#636363; --danger:#c0392b; --ok:#2e7d32; --ok-bg:#e9f7ec;
    --shadow-sm:0 1px 2px rgba(35,28,20,.07),0 1px 1px rgba(35,28,20,.05);
    --shadow-lg:0 18px 50px rgba(35,28,20,.22);
    /* category colours */
    --c-inner:#6b4fa0; --c-physical:#2e7d6b; --c-deliv:#aa5a3c; --c-other:#5f6b7a;
  }
  :host{all:initial;display:block;}
  *,*::before,*::after{box-sizing:border-box;}
  .pg{min-height:100%;margin:0;font-family:'Jost','Segoe UI',Arial,sans-serif;background:var(--bg);color:var(--text);font-size:16px;line-height:1.55;}
  button{font-family:inherit;font-size:inherit;}
  h1,h2{font-family:'Playfair Display',Georgia,serif;color:var(--gold-dark);margin:0;}
  .wrap{max-width:720px;margin:0 auto;padding:16px 16px 120px;}
  .sess-head{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:16px;margin:16px 0;box-shadow:var(--shadow-sm);}
  .sess-head h1{font-size:22px;}
  .sess-meta{color:var(--muted);font-size:14px;margin-top:4px;}
  .card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:16px;margin-bottom:16px;box-shadow:var(--shadow-sm);}
  label.q{display:block;font-weight:600;color:var(--navy);margin-bottom:8px;}
  textarea{width:100%;font:inherit;padding:8px 12px;border:1px solid var(--border);border-radius:6px;min-height:72px;resize:vertical;background:#fff;color:var(--text);}
  textarea:focus,button:focus-visible,input:focus-visible{outline:3px solid #f2b24d;outline-offset:1px;}
  .btn{background:var(--primary);color:var(--on-primary);border:none;padding:12px 16px;border-radius:6px;font-weight:700;cursor:pointer;min-height:44px;}
  .btn:hover{background:var(--primary-dark);}
  .btn.secondary{background:#fff;border:1px solid var(--navy);color:var(--navy);}
  .btn.secondary:hover{background:#faf7f1;}
  .btn.block{width:100%;}
  .link{background:none;border:none;color:var(--gold-dark);text-decoration:underline;cursor:pointer;padding:8px 4px;min-height:44px;}
  .link.danger{color:var(--danger);}
  .section-title{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin:24px 0 8px;}
  .section-title h2{font-size:19px;}
  .count{color:var(--muted);font-size:14px;}
  .empty{border:2px dashed var(--line);border-radius:10px;padding:24px 16px;text-align:center;color:var(--muted);margin-bottom:16px;}

  /* step cards */
  .step{display:flex;gap:12px;background:var(--card);border:1px solid var(--line);border-left:6px solid var(--cat,#999);border-radius:10px;padding:16px;margin-bottom:8px;box-shadow:var(--shadow-sm);}
  .step-num{flex:0 0 32px;height:32px;border-radius:50%;background:var(--cat,#999);color:#fff;font-weight:700;display:flex;align-items:center;justify-content:center;}
  .step-body{flex:1;min-width:0;}
  .step-cat{font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:var(--cat,#999);}
  .step-seq{font-size:18px;font-weight:600;color:var(--navy);}
  .step-detail{font-size:14px;margin-top:4px;}
  .step-detail .tag{display:inline-block;padding:0 8px;border-radius:10px;background:var(--gold-tint);color:var(--gold-dark);font-weight:600;font-size:13px;margin-right:4px;}
  .step-detail .tag.yes{background:var(--ok-bg);color:var(--ok);}
  .step-notes{white-space:pre-wrap;margin-top:4px;font-size:15px;}
  .step-actions{display:flex;flex-wrap:wrap;gap:0 8px;margin-top:4px;}
  .cat-inner{--cat:var(--c-inner);} .cat-physical{--cat:var(--c-physical);} .cat-deliverance{--cat:var(--c-deliv);} .cat-other{--cat:var(--c-other);}

  .bottom-bar{position:fixed;left:0;right:0;bottom:0;background:rgba(250,248,244,.97);border-top:1px solid var(--line);padding:12px 16px;box-shadow:0 -4px 16px rgba(35,28,20,.08);}
  .bottom-bar .inner{max-width:720px;margin:0 auto;display:flex;gap:8px;}
  .bottom-bar .btn{flex:1;}

  /* sheet */
  .sheet-bg{position:fixed;inset:0;background:rgba(30,25,20,.45);display:none;align-items:flex-end;justify-content:center;z-index:50;}
  .sheet-bg.open{display:flex;}
  .sheet{background:#fff;width:100%;max-width:720px;max-height:92dvh;overflow:auto;border-radius:16px 16px 0 0;padding:16px 16px 24px;box-shadow:var(--shadow-lg);animation:up .22s ease;}
  @keyframes up{from{transform:translateY(40px);opacity:.4;}to{transform:none;opacity:1;}}
  .sheet-head{display:flex;align-items:center;gap:8px;margin-bottom:8px;}
  .sheet-head h2{flex:1;font-size:20px;}
  .crumb{font-size:14px;color:var(--muted);margin-bottom:16px;}
  .choices{display:grid;grid-template-columns:1fr 1fr;gap:8px;}
  .choice{display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;background:#fff;border:2px solid var(--line);border-left:6px solid var(--cat,var(--border));border-radius:10px;padding:12px 16px;cursor:pointer;min-height:64px;color:var(--navy);}
  .choice:hover{border-color:var(--cat,var(--border));background:#fdfbf7;}
  .choice b{font-size:17px;}
  .choice small{color:var(--muted);font-size:13px;}
  .seq-list{display:flex;flex-direction:column;gap:8px;}
  .seq-list .choice{min-height:52px;flex-direction:row;align-items:center;justify-content:space-between;}
  .used{font-size:12px;color:var(--muted);font-weight:500;}
  .seg{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px;}
  .seg button{flex:1 1 auto;min-height:44px;padding:8px 12px;border:1px solid var(--border);background:#fff;border-radius:6px;color:var(--navy);cursor:pointer;}
  .seg button[aria-pressed="true"]{background:var(--navy);color:#fff;border-color:var(--navy);}
  input[type=text]{width:100%;font:inherit;padding:8px 12px;border:1px solid var(--border);border-radius:6px;min-height:44px;}
  .guess{font-size:12px;font-weight:600;color:#7a5a00;background:#fff4d6;border-radius:4px;padding:1px 6px;margin-left:4px;vertical-align:middle;}
  .sheet-foot{display:flex;gap:8px;margin-top:16px;}
  .sheet-foot .btn{flex:1;}

  /* deliverance */
  .req{font-size:12px;font-weight:500;color:var(--muted);margin-left:4px;}
  .spirit{border:1px solid var(--line);border-left:4px solid var(--c-deliv);border-radius:8px;padding:12px;margin-bottom:8px;background:#fdfbf7;}
  .spirit-head{display:flex;align-items:center;justify-content:space-between;color:var(--navy);}
  .sp-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px 16px;}
  .sp-field{display:flex;flex-direction:column;gap:4px;min-width:0;}
  .sp-wide{grid-column:span 1;}
  .sp-label{font-size:14px;font-weight:600;color:var(--navy);}
  .sp-field input{width:100%;font:inherit;padding:8px 12px;border:1px solid var(--border);border-radius:6px;min-height:44px;background:#fff;}
  .seg.sm{margin-bottom:0;flex-wrap:nowrap;} .seg.sm button{flex:1;}
  .sp-list{margin:8px 0 0;padding-left:20px;font-size:15px;}
  .sp-list li{margin-bottom:4px;} .sp-bits{color:var(--muted);font-size:14px;}
  .ih-block{border:1px solid var(--line);border-left:4px solid var(--c-inner);border-radius:8px;padding:12px;margin:0 0 8px 24px;background:#f7f4fb;}
  .ih-block .sp-field{margin-top:8px;} .ih-li .tag{margin-left:8px;}
  .ih-block textarea{min-height:56px;}
  .seg.seg-wrap button{flex:1 1 auto;}
  .ground-btn{background:var(--c-inner);color:#fff;margin:-4px 0 8px;}
  .ground-btn:hover{background:#563e83;}
  .ih-li{list-style:none;margin-left:-4px;padding-left:8px;border-left:3px solid var(--c-inner);}
  @media (max-width:560px){ .ih-block{margin-left:12px;} }
  .errline{color:var(--danger);font-weight:600;min-height:1.2em;margin-top:8px;}
  @media (max-width:560px){ .sp-grid{grid-template-columns:1fr;} }

  .ih-panel{border:1px solid var(--line);border-left:4px solid var(--c-inner);border-radius:8px;padding:12px;margin:8px 0;background:#f7f4fb;}
  .ih-panel > .sp-label{color:var(--c-inner);}
  .ih-entry{background:#fff;border:1px solid var(--line);border-radius:8px;padding:12px;margin:8px 0;}
  .ih-entry .sp-field,.spirit .sp-field{margin-top:12px;}
  .ih-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}
  .ih-head b{flex:1;color:var(--navy);}
  .nested{margin:8px 0 0 12px;padding-left:12px;border-left:2px solid var(--line);}
  .pills{display:flex;flex-wrap:wrap;gap:8px;}
  .pills button{min-height:44px;padding:8px 12px;border:1px solid var(--border);background:#fff;border-radius:22px;color:var(--navy);cursor:pointer;}
  .pills button[aria-pressed="true"]{background:var(--navy);color:#fff;border-color:var(--navy);}
  .pills button[aria-pressed="true"]::before{content:"✓ ";}
  .seg.yn{margin-bottom:0;max-width:320px;flex-wrap:nowrap;} .seg.yn button{flex:1;}
  .seg.yn.wide{max-width:none;} .seg.yn.wide button{padding:8px 4px;white-space:nowrap;}
  .return-btn{background:var(--c-inner);color:#fff;margin-top:8px;}
  .return-btn:hover{background:#563e83;}
  .spirit .sp-field:first-of-type{margin-top:8px;}
  .flash{animation:flash 1.6s ease;}
  @keyframes flash{0%,40%{background:#fff4d6;}100%{background:transparent;}}

  /* saved view */
  .saved .need{white-space:pre-wrap;}
  pre{background:#f4f1ea;border-radius:8px;padding:12px;font-size:12px;overflow:auto;}
  @media (max-width:480px){ .choices{grid-template-columns:1fr;} .sess-head h1{font-size:20px;} }
`;
  const RO_CSS = `.psro{
    --navy:#474747; --gold:#aa5a3c; --gold-dark:#8a4a30; --gold-tint:#f3e7e0;
    --primary:#f28a00; --primary-dark:#ce7500; --on-primary:#1a1a1a;
    --bg:#faf8f4; --card:#fff; --border:#9d8b67; --line:#e2d9c6;
    --text:#565656; --muted:#636363; --danger:#c0392b; --ok:#2e7d32; --ok-bg:#e9f7ec;
    --shadow-sm:0 1px 2px rgba(35,28,20,.07),0 1px 1px rgba(35,28,20,.05);
    --shadow-lg:0 18px 50px rgba(35,28,20,.22);
    /* category colours */
    --c-inner:#6b4fa0; --c-physical:#2e7d6b; --c-deliv:#aa5a3c; --c-other:#5f6b7a;
  font-family:'Jost','Segoe UI',Arial,sans-serif;color:var(--text);font-size:16px;line-height:1.55;}
.psro *{box-sizing:border-box;}
.psro label.q{margin-top:0;text-transform:none;letter-spacing:normal;font-size:16px;}
.psro ul{margin-top:8px;margin-bottom:0;}
.psro .card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:16px;margin-bottom:16px;box-shadow:var(--shadow-sm);}
.psro label.q{display:block;font-weight:600;color:var(--navy);margin-bottom:8px;}
.psro .step{display:flex;gap:12px;background:var(--card);border:1px solid var(--line);border-left:6px solid var(--cat,#999);border-radius:10px;padding:16px;margin-bottom:8px;box-shadow:var(--shadow-sm);}
.psro .step-num{flex:0 0 32px;height:32px;border-radius:50%;background:var(--cat,#999);color:#fff;font-weight:700;display:flex;align-items:center;justify-content:center;}
.psro .step-body{flex:1;min-width:0;}
.psro .step-cat{font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:var(--cat,#999);}
.psro .step-seq{font-size:18px;font-weight:600;color:var(--navy);}
.psro .step-detail{font-size:14px;margin-top:4px;}
.psro .step-detail .tag{display:inline-block;padding:0 8px;border-radius:10px;background:var(--gold-tint);color:var(--gold-dark);font-weight:600;font-size:13px;margin-right:4px;}
.psro .step-detail .tag.yes{background:var(--ok-bg);color:var(--ok);}
.psro .step-notes{white-space:pre-wrap;margin-top:4px;font-size:15px;}
.psro .step-actions{display:flex;flex-wrap:wrap;gap:0 8px;margin-top:4px;}
.psro .cat-inner{--cat:var(--c-inner);}
.psro .cat-physical{--cat:var(--c-physical);}
.psro .cat-deliverance{--cat:var(--c-deliv);}
.psro .cat-other{--cat:var(--c-other);}
.psro .sp-list{margin:8px 0 0;padding-left:20px;font-size:15px;}
.psro .sp-list li{margin-bottom:4px;}
.psro .sp-bits{color:var(--muted);font-size:14px;}
.psro .ih-li .tag{margin-left:8px;}
.psro .ih-li{list-style:none;margin-left:-4px;padding-left:8px;border-left:3px solid var(--c-inner);}`;

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const clone = o => JSON.parse(JSON.stringify(o));
  const blank = v => v===undefined || v===null || v==='' || (Array.isArray(v) && !v.length);
  const DEF = id => S.DEFAULT_TYPES.find(t => t.id===id);

  // ---- prayer types -> the prototype's lists --------------------------------
  let T = null;            // types in use
  const typ = id => T.find(t => t.id===id) || DEF(id);
  const qOf = (list, id) => (list||[]).find(x => x.id===id);
  // Built-in question: shown if still in the type; prototype wording unless
  // the label was changed in Prayer types.
  function lab(list, defList, id, fallback){
    const x = qOf(list, id), d = qOf(defList, id);
    return x && d && x.label!==d.label ? x.label : fallback;
  }
  const opts = (x, fb) => x ? (x.type==='yesno' ? ['Yes','No'] : (x.options && x.options.length ? x.options : fb)) : fb;
  const BUILTIN_SEQ = ['blessing','how','pjSaw','pjHeard','lpHeard','lpDetails'];
  const BUILTIN_COMMON = ['details','effect'];
  const BUILTIN_TEST = ['test','testHow','testName','respond'];
  const BUILTIN_SPIRIT = ['name','underlings','howMany','leader','leaderName','func','ground','groundWhy','groundDetails','deal','dealDetails','removed','manif','manifDetails'];
  const extras = (list, builtins) => (list||[]).filter(x => !builtins.includes(x.id));
  const CATS = () => T.map(t => ({ id:t.id, name:t.name, hint:t.hint||'' }));
  const catOf = id => CATS().find(c => c.id===id) || { id, name:id };
  const seqNames = t => (t.sequences||[]).map(s => s.name);
  const seqConf = (t, name) => (t.sequences||[]).find(s => s.name===name);
  const isDefaultList = t => JSON.stringify(seqNames(t))===JSON.stringify(seqNames(DEF(t.id)));
  const effectQ = t => qOf(t.common, 'effect');
  const EFFECTS = t => opts(effectQ(t), ['Yes','Some','No','Not sure']);
  const multi = t => t.kind!=='deliverance' && !t.oneSequence;

  // Old 2026-12-09.2/.3 shape ({entries:[{seq,a}]}, testHow) -> prototype shape.
  function entryToIh(e){
    const a = Object.assign({}, e.a || {});
    const how = Array.isArray(a.how) ? a.how : [];
    delete a.how;
    return Object.assign({ seq:e.seq, hmPJ: how.includes('Presenting Jesus'), hmLP: how.includes('Listening prayer') }, a);
  }
  function normalize(s, types){
    if(!s) return s;
    s = clone(s);
    if(Array.isArray(s.entries)){
      const t = types.find(x => x.id===s.cat) || DEF(s.cat) || {};
      const list = s.entries.filter(e => e && e.seq);
      if(t.oneSequence && list.length){ const e = entryToIh(list[0]); delete e.hmPJ; delete e.hmLP; Object.assign(s, e); }
      else s.ih = list.map(entryToIh);
      delete s.entries;
    }
    if(s.deliv){
      if(s.deliv.testHow && !s.deliv.testChecks){ s.deliv.testChecks = s.deliv.testHow; delete s.deliv.testHow; }
      (s.deliv.spirits||[]).forEach(sp => { sp.ih = (sp.ih||[]).map(e => e && e.a ? entryToIh(e) : e); });
    }
    return s;
  }

  // ---- state ------------------------------------------------------------
  let host = null, root = null, page = null, draft = null, opt = null, saving = false, startJson = '';
  // Form mode (2026-12-09.5): the list sits inside the app's own Session
  // Notes form (root), the Add/Edit step sheet in its own host on <body>
  // (sroot) so the form's scrolling can't move it.
  let formMode = false, shost = null, sroot = null;
  const $ = s => (sroot && sroot.querySelector(s)) || (root && root.querySelector(s));
  const newIh = () => ({ seq:null, other:'', blessing:null, hmPJ:false, hmLP:false, pjSaw:null, pjHeard:null, lpHeard:null, lpDetails:'', details:'', effect:null });
  const newSpirit = () => ({ name:'', underlings:null, howMany:'', leader:null, leaderName:'', func:'', ground:null, groundWhy:[], groundDetails:'',
    deal:null, dealDetails:'', ih:[], ihDone:false, removed:null, manif:null, manifDetails:'' });

  // ---- tiny path helpers: paths are dotted, relative to draft ----
  function getp(path){ return path.split('.').reduce((o,k) => o==null ? o : o[k], draft); }
  function setp(path, v){ const ks = path.split('.'), last = ks.pop(); ks.reduce((o,k) => o[k], draft)[last] = v; }
  function keepScroll(fn, after){ const sh = $('#sheet'), y = sh.scrollTop; fn(); renderSheet(); sh.scrollTop = y; if (after) after(); }
  function setv0(path, v){ keepScroll(() => setp(path, getp(path) === v ? null : v)); }
  function flip(path){ keepScroll(() => setp(path, !getp(path))); }
  function tog(path, v){ keepScroll(() => { let a = getp(path); if(!Array.isArray(a)){ a = []; setp(path, a); } const i = a.indexOf(v); i < 0 ? a.push(v) : a.splice(i,1); }); }
  function addTo(path, kind){ keepScroll(() => getp(path).push(kind==='ih' ? newIh() : newSpirit())); }
  function removeAt(path, i, what){ if (confirm('Remove this ' + what + '?')) keepScroll(() => getp(path).splice(i,1)); }

  // ---- field builders ----
  const q = v => esc(JSON.stringify(v));
  function yn(path, label, o=['Yes','No']){
    const cur = getp(path);
    return `<div class="sp-field"><span class="sp-label">${esc(label)}</span>
    <div class="seg yn${o.length>2?' wide':''}" role="group" aria-label="${esc(label)}">${o.map(x => `<button aria-pressed="${cur===x}" onclick='PSP.setv(${q(path)},${q(x)})'>${esc(x)}</button>`).join('')}</div></div>`;
  }
  function txt(path, label, ph=''){
    return `<label class="sp-field"><span class="sp-label">${esc(label)}</span><input type="text" data-b="${path}" value="${esc(getp(path))}" placeholder="${esc(ph)}"></label>`;
  }
  function area(path, label, ph=''){
    return `<label class="sp-field"><span class="sp-label">${esc(label)}</span><textarea data-b="${path}" placeholder="${esc(ph)}" style="min-height:56px">${esc(getp(path))}</textarea></label>`;
  }
  function checks(path, label, o){
    const cur = getp(path) || [];
    return `<div class="sp-field"><span class="sp-label">${esc(label)}</span>
    <div class="pills" role="group" aria-label="${esc(label)}">${o.map(x => `<button aria-pressed="${cur.includes(x)}" onclick='PSP.tog(${q(path)},${q(x)})'>${esc(x)}</button>`).join('')}</div></div>`;
  }
  function bools(items, label){ // items: [[path, text]]
    return `<div class="sp-field"><span class="sp-label">${esc(label)}</span>
    <div class="pills" role="group" aria-label="${esc(label)}">${items.map(([p,t]) => `<button aria-pressed="${!!getp(p)}" onclick='PSP.flip(${q(p)})'>${esc(t)}</button>`).join('')}</div></div>`;
  }
  // A question added in Prayer types (not one of the prototype's own).
  function shownExtra(x, obj){
    if(!x.showIf || !x.showIf.id) return true;
    const v = obj ? obj[x.showIf.id] : undefined;
    return Array.isArray(v) ? v.includes(x.showIf.is) : v===x.showIf.is;
  }
  function extraField(base, x){
    const p = base ? base + '.' + x.id : x.id;
    if(x.type==='yesno') return yn(p, x.label);
    if(x.type==='choice') return yn(p, x.label, x.options||[]);
    if(x.type==='checks') return checks(p, x.label, x.options||[]);
    if(x.type==='textarea') return area(p, x.label, x.placeholder||'');
    return txt(p, x.label, x.placeholder||'');
  }
  const extraFields = (base, list, obj) => list.filter(x => shownExtra(x, obj)).map(x => extraField(base, x)).join('');
  const shortOf = x => x.short || String(x.label||'').replace(/\?\s*$/, '');
  const extraBits = (list, obj) => list.filter(x => shownExtra(x, obj) && !blank(obj[x.id]))
    .map(x => shortOf(x) + ': ' + (Array.isArray(obj[x.id]) ? obj[x.id].join(', ') : obj[x.id]));

  // ---- Inner healing editor (used for an Inner healing step and for dealing with ground) ----
  function ihEditor(path, tid){
    const t = typ(tid || 'inner');
    const arr = getp(path);
    const word = t.id==='inner' ? 'inner healing' : t.name.toLowerCase();
    return arr.map((e,j) => ihEntry(path, e, j, t)).join('') +
      `<button class="btn secondary block" style="margin-top:8px" onclick='PSP.addTo(${q(path)},"ih")'>+ Add ${arr.length ? 'another' : 'an'} ${esc(word)} sequence</button>`;
  }
  function ihEntry(base, e, j, t){
    const p = base + '.' + j;
    if (!e.seq){
      return `<div class="ih-entry"><div class="ih-head"><b>Sequence ${j+1}: which one?</b>
        <button class="link danger" onclick='PSP.removeAt(${q(base)},${j},"sequence")'>Remove</button></div>
      <div class="pills" style="margin-top:8px">${seqNames(t).map(s => `<button onclick='PSP.setv(${q(p+".seq")},${q(s)})'>${esc(s)}</button>`).join('')}</div>
      <label class="sp-field"><span class="sp-label">Or something else</span>
        <span style="display:flex;gap:8px"><input type="text" data-b="${p}.other" value="${esc(e.other)}" placeholder="Type the sequence name">
        <button class="btn secondary" onclick='PSP.useOther(${q(p)})'>Use</button></span></label></div>`;
    }
    const sc = seqConf(t, e.seq), dsc = seqConf(DEF('inner'), e.seq) || { questions:[] };
    const sq = sc ? sc.questions||[] : [];
    let sub = '';
    if (qOf(sq,'blessing')) sub += yn(p+'.blessing', lab(sq, dsc.questions, 'blessing', 'Blessing?'));
    if (qOf(sq,'how')){
      sub += bools([[p+'.hmPJ','Presenting Jesus'],[p+'.hmLP','Listening prayer']], lab(sq, dsc.questions, 'how', 'How? (tick one or both)'));
      if (e.hmPJ) sub += `<div class="nested"><span class="sp-label">Presenting Jesus</span>${qOf(sq,'pjSaw')?yn(p+'.pjSaw','Saw Jesus?'):''}${qOf(sq,'pjHeard')?yn(p+'.pjHeard','Heard Jesus?'):''}</div>`;
      if (e.hmLP) sub += `<div class="nested"><span class="sp-label">Listening prayer</span>${qOf(sq,'lpHeard')?yn(p+'.lpHeard','Heard Jesus?'):''}${qOf(sq,'lpDetails')?txt(p+'.lpDetails','Details'):''}</div>`;
    }
    sub += extraFields(p, extras(sq, BUILTIN_SEQ), e);
    const c = t.common||[], dc = DEF('inner').common;
    const tail = (qOf(c,'details') ? txt(p+'.details', lab(c, dc, 'details', 'Details')) : '')
      + (qOf(c,'effect') ? yn(p+'.effect', lab(c, dc, 'effect', 'Was there an effect?'), EFFECTS(t)) : '')
      + extraFields(p, extras(c, BUILTIN_COMMON), e);
    return `<div class="ih-entry"><div class="ih-head"><b>Sequence ${j+1}: ${esc(e.seq)}</b>
      <button class="link" onclick='PSP.setv(${q(p+".seq")},null)'>Change</button>
      <button class="link danger" onclick='PSP.removeAt(${q(base)},${j},"sequence")'>Remove</button></div>
    ${sub}${tail}</div>`;
  }
  function useOther(p){ const v = (getp(p+'.other')||'').trim(); if (v) keepScroll(() => setp(p+'.seq', v)); }

  function ihLines(arr, t){
    t = t || typ('inner');
    return (arr||[]).filter(e => e.seq).map(e => {
      const bits = [];
      if (e.seq==='Forgiveness' && e.blessing) bits.push('Blessing: ' + e.blessing);
      if (e.seq==='Healing a memory'){
        if (e.hmPJ) bits.push('Presenting Jesus (saw: ' + (e.pjSaw||'—') + ', heard: ' + (e.pjHeard||'—') + ')');
        if (e.hmLP) bits.push('Listening prayer (heard: ' + (e.lpHeard||'—') + ')' + (e.lpDetails ? ': ' + e.lpDetails : ''));
      }
      const sc = seqConf(t, e.seq);
      bits.push(...extraBits(extras(sc ? sc.questions : [], BUILTIN_SEQ), e));
      if (e.details) bits.push(e.details);
      bits.push(...extraBits(extras(t.common, BUILTIN_COMMON), e));
      return `<li class="ih-li"><b>${esc(e.seq)}</b>${e.effect?` <span class="tag ${e.effect==='Yes'?'yes':''}">Effect: ${esc(e.effect)}</span>`:''}
      ${bits.length?`<div class="sp-bits">${esc(bits.join(' · '))}</div>`:''}</li>`;
    }).join('');
  }

  // ---- main page ----
  function render(){
    const st = page.steps;
    const steps = st.map((s,i) => stepCard(s,i)).join('');
    $('#app').innerHTML = (formMode ? '' : `
    <div class="sess-head">
      <div class="sheet-head" style="margin:0"><h1 style="flex:1">Session notes</h1><button class="link" onclick="PSP.close()">Close</button></div>
      <div class="sess-meta">${esc(opt.meta||'')}${opt.team ? `<br>Team: ${esc(opt.team)}` : ''}</div>
    </div>`) + `
    <div class="card">
      <label class="q" for="need">Main prayer need</label>
      <textarea id="need" placeholder="What did they come for prayer about?">${esc(page.need)}</textarea>
    </div>
    <div class="section-title"><h2>Steps</h2><span class="count">${st.length ? st.length + (st.length===1?' step':' steps') : ''}</span></div>
    ${steps || `<div class="empty">No steps yet. Tap <b>Add step</b> each time you move into a new part of the session.</div>`}
    <button class="btn secondary block" onclick="PSP.openAdd()">+ Add step</button>
    ${formMode ? '' : `<div class="errline" id="pageErr" role="alert"></div>
    <div class="bottom-bar"><div class="inner"><button class="btn" id="btnSave" onclick="PSP.save()">${saving ? 'Saving…' : 'Save notes'}</button></div></div>`}`;
    $('#need').addEventListener('input', e => page.need = e.target.value);
  }

  function stepCard(s, i, readOnly){
    const c = catOf(s.cat), t = typ(s.cat);
    let body;
    if (s.cat==='deliverance') body = delivSummary(s.deliv);
    else if (Array.isArray(s.ih)) body = `<ul class="sp-list">${ihLines(s.ih, t)}</ul>`;
    else {
      const sc = seqConf(t, s.seq);
      const more = extraBits(extras(sc ? sc.questions : [], BUILTIN_SEQ), s).concat(s.details ? [s.details] : [], extraBits(extras(t.common, BUILTIN_COMMON), s));
      body = `<div class="step-seq">${esc(s.seq)}</div>${s.effect?`<div class="step-detail"><span class="tag ${s.effect==='Yes'?'yes':''}">Effect: ${esc(s.effect)}</span></div>`:''}${more.length?`<div class="sp-bits">${esc(more.join(' · '))}</div>`:''}`;
    }
    const n = readOnly ? 0 : page.steps.length;
    return `<div class="step cat-${esc(s.cat)}">
    <div class="step-num" aria-hidden="true">${i+1}</div>
    <div class="step-body">
      <div class="step-cat">${esc(c.name)}</div>
      ${body}
      ${s.notes ? `<div class="step-notes">${esc(s.notes)}</div>` : ''}
      ${readOnly ? '' : `<div class="step-actions">
        <button class="link" onclick="PSP.openEdit(${i})">Edit</button>
        ${i>0 ? `<button class="link" onclick="PSP.move(${i},-1)">Move up</button>` : ''}
        ${i<n-1 ? `<button class="link" onclick="PSP.move(${i},1)">Move down</button>` : ''}
        <button class="link danger" onclick="PSP.removeStep(${i})">Remove</button>
      </div>`}
    </div>
  </div>`;
  }

  function delivSummary(d){
    d = d || {};
    const t = typ('deliverance');
    const sp = d.respond==='Yes' ? d.spirits||[] : [];
    const removed = sp.filter(x => x.removed==='Yes').length;
    const test = d.test==='Yes' ? 'Yes' + (d.testChecks?.length ? ' (' + d.testChecks.join(', ') + ')' : '')
               : d.test ? d.test + (d.testName ? ': ' + d.testName : '') : '—';
    const tx = extraBits(extras(t.testQuestions, BUILTIN_TEST), d);
    const sx = extras(t.spiritQuestions, BUILTIN_SPIRIT);
    const gt = typ(t.groundType || 'inner');
    const lines = sp.map(x => {
      const bits = [];
      if (x.underlings) bits.push('Underlings: ' + (x.underlings==='Yes' ? (x.howMany || 'Yes') : 'No'));
      if (x.func) bits.push('Function: ' + x.func);
      if (x.leader) bits.push('Leader: ' + (x.leader==='Yes' ? (x.leaderName || 'Yes') : 'No'));
      if (x.ground) bits.push('Ground: ' + (x.ground==='Yes' ? ([...(x.groundWhy||[]), x.groundDetails].filter(Boolean).join(', ') || 'Yes') : 'No'));
      if (x.ground==='Yes' && x.deal==='No') bits.push('Ground not dealt with' + (x.dealDetails ? ': ' + x.dealDetails : ''));
      if (x.manif) bits.push('Manifestations: ' + (x.manif==='Yes' ? (x.manifDetails || 'Yes') : 'No'));
      if (x.removed) bits.push('Removed: ' + x.removed);
      bits.push(...extraBits(sx, x));
      const ih = x.ground==='Yes' && x.deal==='Yes' ? ihLines(x.ih, gt) : '';
      return `<li><b>${esc(x.name||'Unnamed spirit')}</b> ${bits.length?`<div class="sp-bits">${esc(bits.join(' · '))}</div>`:''}
      ${ih ? `<div class="sp-bits" style="margin-top:4px"><span class="step-cat cat-inner">${esc(gt.name)} for the ground</span></div><ul class="sp-list" style="margin-top:4px">${ih}</ul>` : ''}</li>`;
    }).join('');
    return `<div class="step-seq">Tested for spirits: ${esc(test)}</div>
    <div class="step-detail">Evil spirits responded: <b>${esc(d.respond||'—')}</b>${sp.length?` · ${sp.length} spirit${sp.length>1?'s':''}, ${removed} removed`:''}</div>
    ${tx.length ? `<div class="sp-bits">${esc(tx.join(' · '))}</div>` : ''}
    ${lines?`<ul class="sp-list">${lines}</ul>`:''}`;
  }

  // ---- add / edit sheet ----
  function openAdd(){ draft = { editIndex:null, page:1, cat:null, seq:null, effect:null, notes:'' }; renderSheet(); openSheet(); }
  function openEdit(i){
    const s = clone(page.steps[i]), t = typ(s.cat);
    draft = { editIndex:i, ...s, page: s.cat==='deliverance' ? 'deliv' : Array.isArray(s.ih) ? 'inner' : 3 };
    if(draft.page==='inner' && !multi(t)) draft.page = 'inner';
    renderSheet(); openSheet();
  }
  function openSheet(){ $('#sheetBg').classList.add('open'); if(shost) shost.style.display='block'; else host.style.overflow='hidden'; $('#sheet').scrollTop = 0; }
  function closeSheet(){ $('#sheetBg').classList.remove('open'); if(shost) shost.style.display='none'; else host.style.overflow='auto'; draft=null; }
  const NOTES_LABEL = 'Notes for this part of the session';
  function foot(){ return `<label class="q" for="stepNotes" style="margin-top:16px">${NOTES_LABEL}</label>
  <textarea id="stepNotes" data-b="notes" placeholder="Anything else from this part of the session">${esc(draft.notes)}</textarea>
  <div class="errline" id="stepErr" role="alert"></div>
  <div class="sheet-foot"><button class="btn secondary" onclick="PSP.closeSheet()">Cancel</button>
  <button class="btn" onclick="PSP.commitStep()">${draft.editIndex===null?'Add this step':'Save step'}</button></div>`; }
  const changeCat = c => `<div class="crumb"><span class="step-cat cat-${c}">${esc(catOf(c).name)}</span> · <button class="link" style="min-height:0;padding:0" onclick="PSP.page(1)">Change category</button></div>`;

  function renderSheet(){
    const n = draft.editIndex === null ? page.steps.length + 1 : draft.editIndex + 1;
    const c = draft.cat && catOf(draft.cat);
    const t = draft.cat && typ(draft.cat);
    let body = '';
    if (draft.page === 1){
      body = `<div class="crumb">What kind of ministry is this step?</div>
      <div class="choices">${CATS().map(k => `<button class="choice cat-${k.id}" onclick="PSP.pickCat('${k.id}')"><b>${esc(k.name)}</b><small>${esc(k.hint)}</small></button>`).join('')}</div>`;
    } else if (draft.page === 'inner'){
      body = changeCat(draft.cat) + ihEditor('ih', draft.cat) + foot();
    } else if (draft.page === 'deliv'){
      const d = draft.deliv, tq = t.testQuestions||[], dq = DEF('deliverance').testQuestions;
      let test = qOf(tq,'test') ? yn('deliv.test', lab(tq, dq, 'test', 'Did you test for spirits?'), opts(qOf(tq,'test'), ['Yes','Addressed by name'])) : '';
      if (d.test==='Yes' && qOf(tq,'testHow')) test += checks('deliv.testChecks', lab(tq, dq, 'testHow', 'How?'), opts(qOf(tq,'testHow'), ["Reimer ?'s",'HS prompt']));
      if (d.test && d.test!=='Yes' && qOf(tq,'testName')) test += txt('deliv.testName', lab(tq, dq, 'testName', 'Name'));
      test += extraFields('deliv', extras(tq, BUILTIN_TEST), d);
      const spirits = d.respond==='Yes' ? `<div class="sp-label" style="margin-top:16px">Spirit inventory</div>
      ${d.spirits.map((x,i) => spiritCard(x,i)).join('')}
      <button class="btn secondary block" onclick='PSP.addTo("deliv.spirits","spirit")'>+ Add spirit</button>` : '';
      body = changeCat('deliverance') + test + (d.test || !qOf(tq,'test') ? yn('deliv.respond', lab(tq, dq, 'respond', 'Did evil spirits respond?')) : '') + spirits + foot();
    } else if (draft.page === 2){
      body = `<div class="crumb"><span class="step-cat cat-${c.id}">${esc(c.name)}</span> · Which sequence?${isDefaultList(t) && t.id!=='inner' ? ' <span class="guess">placeholder list</span>' : ''}</div>
      <div class="seq-list">${seqNames(t).map(s => `<button class="choice cat-${c.id}" onclick="PSP.pickSeq(this.dataset.v)" data-v="${esc(s)}"><b>${esc(s)}</b></button>`).join('')}
        <div class="card" style="margin:8px 0 0"><label class="q" for="seqOther">Something else</label>
          <div style="display:flex;gap:8px"><input type="text" id="seqOther" placeholder="Type the sequence name"><button class="btn secondary" onclick="PSP.pickSeqOther()">Use</button></div></div>
      </div>
      <div class="sheet-foot"><button class="btn secondary" onclick="PSP.page(1)">Back</button></div>`;
    } else {
      const sc = seqConf(t, draft.seq), sq = sc ? sc.questions||[] : [], cm = t.common||[], dc = DEF('physical').common;
      body = `<div class="crumb"><span class="step-cat cat-${c.id}">${esc(c.name)}</span> · <b>${esc(draft.seq)}</b>
        <button class="link" onclick="PSP.page(2)">Change</button></div>
      ${extraFields('', extras(sq, BUILTIN_SEQ), draft)}${qOf(cm,'details') ? txt('details', lab(cm, DEF('inner').common, 'details', 'Details')) : ''}${qOf(cm,'effect') ? yn('effect', lab(cm, dc, 'effect', 'Was there an effect?'), EFFECTS(t)) : ''}${extraFields('', extras(cm, BUILTIN_COMMON), draft)}` + foot();
    }
    $('#sheet').innerHTML = `<div class="sheet-head"><h2 id="sheetTitle">${draft.editIndex===null?'Add step':'Edit step'} ${n}</h2>
    <button class="link" onclick="PSP.closeSheet()">Close</button></div>${body}`;
    (sroot || root).querySelectorAll('#sheet [data-b]').forEach(el => el.addEventListener('input', e => setp(el.dataset.b, e.target.value)));
  }

  function spiritCard(x, i){
    const p = 'deliv.spirits.' + i;
    const t = typ('deliverance'), L = t.spiritQuestions||[], D = DEF('deliverance').spiritQuestions;
    const has = id => !!qOf(L, id);
    const lb = (id, fb) => lab(L, D, id, fb);
    const gt = typ(t.groundType || 'inner');
    const gword = gt.id==='inner' ? 'Inner healing' : gt.name;
    let f = has('name') ? txt(p+'.name', lb('name','Spirit name')) : '';
    if (has('underlings')) f += yn(p+'.underlings', lb('underlings','Underlings?'));
    if (x.underlings==='Yes' && has('howMany')) f += txt(p+'.howMany', lb('howMany','How many?'), 'A number, or something like "Many"');
    if (has('leader')) f += yn(p+'.leader', lb('leader','Leader directly above?'));
    if (x.leader==='Yes' && has('leaderName')) f += txt(p+'.leaderName', lb('leaderName',"Leader's name"));
    if (has('func')) f += txt(p+'.func', lb('func','Function?'));
    f += extraFields(p, extras(L, BUILTIN_SPIRIT), x);
    f += yn(p+'.ground', lb('ground','Ground?'));
    if (x.ground==='Yes'){
      if (has('groundWhy')) f += checks(p+'.groundWhy', lb('groundWhy','What ground?'), opts(qOf(L,'groundWhy'), ['Unforgiveness','Sin','Trauma','Secret','Other']));
      if (has('groundDetails')) f += txt(p+'.groundDetails', lb('groundDetails','Details'));
      f += yn(p+'.deal', lb('deal','Deal with the ground?'));
      if (x.deal==='No' && has('dealDetails')) f += txt(p+'.dealDetails', lb('dealDetails','Details'), 'For example, the leader decided to end the session');
      if (x.deal==='Yes'){
        if (!x.ihDone) f += `<div class="ih-panel"><span class="sp-label">${esc(gword)} for the ground of ${esc(x.name||'this spirit')}</span>
          ${ihEditor(p+'.ih', gt.id)}
          <button class="btn return-btn block" onclick="PSP.returnToDeliv(${i})">Return to deliverance: ${esc(x.name||'this spirit')}</button></div>`;
        else f += `<div class="ih-panel"><span class="sp-label">${esc(gword)} for the ground</span>
          <ul class="sp-list">${ihLines(x.ih, gt) || '<li>No sequences recorded</li>'}</ul>
          <button class="link" onclick='PSP.flip(${q(p+".ihDone")})'>Edit ${esc(gword.toLowerCase())}</button></div>`;
      }
    }
    const resolved = x.ground==='No' || (x.ground==='Yes' && (x.deal==='No' || (x.deal==='Yes' && x.ihDone)));
    if (resolved) f += `<div id="sp-${i}-rest">${yn(p+'.removed', lb('removed','Removed?'))}${has('manif') ? yn(p+'.manif', lb('manif','Was there manifestations?')) : ''}${x.manif==='Yes' && has('manifDetails') ? txt(p+'.manifDetails', lb('manifDetails','Details')) : ''}</div>`;
    return `<div class="spirit" id="sp-${i}"><div class="spirit-head"><b>Spirit ${i+1}${x.name?': '+esc(x.name):''}</b>
      ${draft.deliv.spirits.length>1?`<button class="link danger" onclick='PSP.removeAt("deliv.spirits",${i},"spirit")'>Remove spirit</button>`:''}</div>${f}</div>`;
  }
  function returnToDeliv(i){
    draft.deliv.spirits[i].ihDone = true; renderSheet();
    const el = (sroot || root).getElementById('sp-'+i+'-rest');
    if (el){ el.scrollIntoView({ block:'center', behavior:'smooth' }); el.classList.add('flash'); }
  }

  function pickCat(id){
    if (draft.cat !== id) draft.seq = null;
    draft.cat = id;
    const t = typ(id);
    if (t.kind==='deliverance'){ draft.deliv = draft.deliv || { test:null, testChecks:[], testName:'', respond:null, spirits:[] }; draft.page = 'deliv'; }
    else if (multi(t)){ draft.ih = draft.ih?.length ? draft.ih : [newIh()]; draft.page = 'inner'; }
    else draft.page = 2;
    renderSheet(); $('#sheet').scrollTop = 0;
  }
  function pickSeq(v){ if (!v) return; draft.seq = v; draft.page = 3; renderSheet(); }
  // when "respond" becomes Yes, start the inventory with one empty spirit
  function setv(path, v){
    setv0(path, v);
    if (path==='deliv.respond' && draft.deliv.respond==='Yes' && !draft.deliv.spirits.length) keepScroll(() => draft.deliv.spirits.push(newSpirit()));
    const m = path.match(/^deliv\.spirits\.(\d+)\.deal$/);
    if (m){ const sp = draft.deliv.spirits[+m[1]]; if (sp.deal==='Yes' && !sp.ih.length) keepScroll(() => sp.ih.push(newIh())); }
  }
  const trimmed = o => { const r = {}; Object.keys(o).forEach(k => { if(k==='other') return; const v = typeof o[k]==='string' ? o[k].trim() : o[k]; if(!blank(v) && v!==false) r[k] = v; }); return r; };

  function commitStep(){
    const err = $('#stepErr'), notes = (draft.notes||'').trim();
    const t = typ(draft.cat);
    let s;
    if (t.kind==='deliverance'){
      const d = draft.deliv;
      const tq = t.testQuestions||[];
      const msg = qOf(tq,'test') && !d.test ? 'Please answer "' + lab(tq, DEF('deliverance').testQuestions, 'test', 'Did you test for spirits?') + '"'
        : !d.respond ? 'Please answer "' + lab(tq, DEF('deliverance').testQuestions, 'respond', 'Did evil spirits respond?') + '"'
        : d.respond==='Yes' && !d.spirits.some(x => (x.name||'').trim()) ? 'Please name at least one spirit.' : '';
      if (msg){ err.textContent = msg; return; }
      const keep = d.respond==='Yes' ? d.spirits.filter(x => (x.name||'').trim() || (x.func||'').trim() || x.ground) : [];
      keep.forEach(x => x.ih = (x.ground==='Yes' && x.deal==='Yes' ? x.ih : []).filter(e => e.seq).map(trimmed));
      s = { cat:'deliverance', deliv:{ ...d, spirits:keep }, notes };
    } else if (draft.page==='inner'){
      const ih = draft.ih.filter(e => e.seq).map(trimmed);
      if (!ih.length){ err.textContent = 'Please choose at least one ' + (t.id==='inner' ? 'inner healing' : t.name.toLowerCase()) + ' sequence.'; return; }
      s = { cat:draft.cat, ih, notes };
    } else {
      const x = trimmed(draft);
      ['editIndex','page','cat','notes','ih','deliv','seq'].forEach(k => delete x[k]);
      s = Object.assign({ cat:draft.cat, seq:draft.seq, effect:draft.effect||null }, x, { notes });
    }
    if (draft.editIndex === null) page.steps.push(s); else page.steps[draft.editIndex] = s;
    closeSheet(); render();
  }
  function move(i,d){ const a = page.steps; [a[i],a[i+d]] = [a[i+d],a[i]]; render(); }
  function removeStep(i){ if (confirm('Remove step ' + (i+1) + '?')) { page.steps.splice(i,1); render(); } }

  // ---- open / save / close (app side) ------------------------------------
  function onKey(e){ if (e.key==='Escape' && draft && host){ e.stopPropagation(); closeSheet(); } }
  const snapshot = () => JSON.stringify({ n: page.need, s: page.steps });
  function closePage(force){
    if (!host) return;
    if (!force && !saving && snapshot()!==startJson && !confirm('Close without saving? Your changes will be lost.')) return;
    document.removeEventListener('keydown', onKey);
    host.remove(); host = root = null; draft = null; page = null;
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
  }
  async function save(){
    if (saving || !opt.onSave) return;
    const err = $('#pageErr');
    err.textContent = '';
    const schema = { SECTIONS:[{ title:'Session notes', questions:[
      { id:'need', label:'Main prayer need', type:'textarea' },
      { id:'steps', label:'Steps', type:'steps' } ] }], PRAYER_TYPES: clone(T) };
    saving = true; render();
    try{
      await opt.onSave({ need: (page.need||'').trim(), steps: clone(page.steps), schema });
      saving = false;
      closePage(true);
    }catch(e){
      saving = false; render();
      $('#pageErr').textContent = e && e.message ? e.message : String(e);
      host.scrollTop = host.scrollHeight;
    }
  }
  // Pull the Main (formerly Chief) prayer need and the steps out of a saved note.
  function fromRecord(rec, types){
    if (!rec) return { need:'', steps:[] };
    const a = rec.answers || {};
    let need = a.need, stepsId = null;
    ((rec.schema && rec.schema.SECTIONS)||[]).forEach(sec => (sec.questions||[]).forEach(x => {
      if (need===undefined && /(chief|main) prayer need/i.test(x.label||'')) need = a[x.id];
      if (x.type==='steps' && !stepsId) stepsId = x.id;
    }));
    const steps = Array.isArray(rec.steps) ? rec.steps : (stepsId && Array.isArray(a[stepsId]) ? a[stepsId] : []);
    return { need: typeof need==='string' ? need : '', steps: steps.map(s => normalize(s, types)) };
  }
  function isStepsRecord(rec){ return !!(rec && (Array.isArray(rec.steps) || S.hasSteps(rec.schema))); }

  function openPage(o){
    if (host) closePage(true);
    opt = o || {};
    T = Array.isArray(opt.types) && opt.types.length ? opt.types : S.typesOf(null);
    page = fromRecord(opt.record, T);
    startJson = snapshot();
    host = document.createElement('div');
    host.id = 'psPageHost';
    host.setAttribute('style', 'position:fixed;inset:0;z-index:1000;overflow:auto;-webkit-overflow-scrolling:touch;background:#faf8f4;');
    root = host.attachShadow({ mode:'open' });
    root.innerHTML = `<style>${PAGE_CSS}</style><div class="pg"><div class="wrap" id="app"></div>
      <div class="sheet-bg" id="sheetBg" role="dialog" aria-modal="true" aria-labelledby="sheetTitle"><div class="sheet" id="sheet"></div></div></div>`;
    document.body.appendChild(host);
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    saving = false; draft = null;
    render();
  }

  const pageSchema = () => ({ SECTIONS:[{ title:'Session notes', questions:[
      { id:'need', label:'Main prayer need', type:'textarea' },
      { id:'steps', label:'Steps', type:'steps' } ] }], PRAYER_TYPES: clone(T) });
  // Put the prototype's Main prayer need + steps inside an element of the
  // app's own Session Notes form. The app keeps its title, Cancel and Save.
  function mountForm(el, o){
    unmountForm();
    if (host) closePage(true);
    opt = o || {}; formMode = true;
    T = Array.isArray(opt.types) && opt.types.length ? opt.types : S.typesOf(null);
    page = fromRecord(opt.record, T);
    host = document.createElement('div');
    host.className = 'ps-form-host';
    root = host.attachShadow({ mode:'open' });
    root.innerHTML = `<style>${PAGE_CSS}.pg{background:transparent;min-height:0;}.wrap{padding:0;max-width:none;margin:0;}</style><div class="pg"><div class="wrap" id="app"></div></div>`;
    el.innerHTML = ''; el.appendChild(host);
    shost = document.createElement('div');
    shost.id = 'psSheetHost';
    shost.setAttribute('style', 'position:fixed;inset:0;z-index:1000;display:none;');
    sroot = shost.attachShadow({ mode:'open' });
    sroot.innerHTML = `<style>${PAGE_CSS}.pg{background:transparent;min-height:0;}</style><div class="pg"><div class="sheet-bg" id="sheetBg" role="dialog" aria-modal="true" aria-labelledby="sheetTitle"><div class="sheet" id="sheet"></div></div></div>`;
    document.body.appendChild(shost);
    document.addEventListener('keydown', onKey, true);
    draft = null; saving = false;
    render();
  }
  function unmountForm(){
    if (!formMode) return;
    document.removeEventListener('keydown', onKey, true);
    if (shost) shost.remove();
    if (host) host.remove();
    host = root = shost = sroot = null; draft = null; page = null; formMode = false;
  }
  // What to save, or { error } while a step is still open.
  function formValue(){
    if (!formMode || !page) return null;
    if (draft) return { error:'Finish the step you are adding or editing (Add this step, or Cancel) before saving.' };
    return { need:(page.need||'').trim(), steps:clone(page.steps), schema:pageSchema() };
  }

  // Read-only view of saved steps (formEngine.renderNotesHtml calls this):
  // the prototype's "Ministry used" card and step cards.
  function readOnlyHtml(steps, schema){
    const prevT = T;
    try { return readOnly0(steps, schema); } finally { T = prevT; }
  }
  function readOnly0(steps, schema){
    T = S.typesOf(schema);
    const list = (Array.isArray(steps) ? steps : []).filter(s => s && T.some(t => t.id===s.cat)).map(s => normalize(s, T));
    if (!list.length) return '';
    if (!document.getElementById('psro-css')){
      const st = document.createElement('style'); st.id = 'psro-css'; st.textContent = RO_CSS; document.head.appendChild(st);
    }
    const totals = {};
    list.forEach(s => totals[s.cat] = (totals[s.cat]||0)+1);
    return `<div class="psro"><div class="card"><label class="q">Ministry used</label>${CATS().filter(c=>totals[c.id]).map(c=>`<span class="step-detail"><span class="tag">${esc(c.name)}: ${totals[c.id]}</span></span>`).join(' ')}</div>
      ${list.map((s,i) => stepCard(s, i, true)).join('')}</div>`;
  }

  // "Jane Sample · Session #2 · Tue, Dec 9, 2026, 7:00 PM"
  function metaLine(name, num, date, time){
    let d = '';
    if (date){
      const dt = new Date(date + 'T' + (time || '00:00'));
      if (!isNaN(dt)){
        d = dt.toLocaleDateString('en-US', { weekday:'short', month:'short', day:'numeric', year:'numeric' });
        if (time) d += ', ' + dt.toLocaleTimeString('en-US', { hour:'numeric', minute:'2-digit' });
      }
    }
    return [name, num ? 'Session #' + num : '', d].filter(Boolean).join(' · ');
  }

  window.PSP = { setv, flip, tog, addTo, removeAt, useOther, openAdd, openEdit, move, removeStep, closeSheet, commitStep,
    pickCat, pickSeq, returnToDeliv, save, close: () => closePage(false),
    page: p => { draft.page = p; renderSheet(); },
    pickSeqOther: () => pickSeq($('#seqOther').value.trim()) };
  Object.assign(S, { mountForm, unmountForm, formValue, openPage, closePage: () => closePage(true), isStepsRecord, readOnlyHtml, metaLine, normalizeStep: s => normalize(s, S.typesOf(null)) });
})();
