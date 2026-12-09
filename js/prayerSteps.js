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
