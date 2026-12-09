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
  const COMMON = () => [
    q('details', 'Details', 'text'),
    q('effect', 'Was there an effect?', 'choice', { options:['Yes','Some','No','Not sure'], short:'Effect' })
  ];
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
    { id:'physical', name:'Physical healing', hint:'Body, illness, pain', kind:'sequences',
      sequences: [ seq('Prayer for healing'), seq('Speaking to the body'), seq('Forgiveness') ],
      common: COMMON() },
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
    { id:'other', name:'Other', hint:'Anything else', kind:'sequences',
      sequences: [ seq('Blessing'), seq('Impartation') ],
      common: COMMON() }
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
    return DEFAULT_TYPES.map(d => clone(t.find(x => x.id===d.id) || d));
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
      const out = keepAnswers(visibleQs(type.testQuestions, d), d);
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
      const miss = visibleQs(type.testQuestions, d).find(x => x.required && blank(d[x.id]));
      if(miss) return `Please answer "${miss.label}"`;
      if(d.respond==='Yes' && !(d.spirits||[]).some(sp => !blank(sp.name))) return 'Please name at least one spirit.';
      return '';
    }
    return (s.entries||[]).some(e => e.seq) ? '' : `Please choose at least one ${type.name.toLowerCase()} sequence.`;
  }

  // ---- read-only summary ----------------------------------------------
  const shortOf = x => x.short || String(x.label||'').replace(/\?\s*$/, '');
  const valText = v => Array.isArray(v) ? v.join(', ') : String(v);
  // "Label: value" for each answer, with a Yes followed by its text / tick
  // box follow-ups merged in: Underlings: 10, Ground: Trauma, details.
  function bits(list, a){
    const vis = visibleQs(list, a), used = new Set(), out = [];
    vis.forEach(x => {
      if(used.has(x.id) || blank(a[x.id])) return;
      if(x.id==='name') return;
      let val = valText(a[x.id]);
      const kids = vis.filter(k => k.showIf && k.showIf.id===x.id && ['text','textarea','number','checks'].includes(k.type) && !blank(a[k.id]));
      if(kids.length && (x.type===YN || x.type==='choice')){
        kids.forEach(k => used.add(k.id));
        val = (val==='Yes' ? '' : val + ', ') + kids.map(k => valText(a[k.id])).join(', ');
      }
      out.push(`${shortOf(x)}: ${val}`);
    });
    return out;
  }
  function entriesHtml(type, entries){
    return (entries||[]).filter(e => e.seq).map(e => {
      const b = bits(entryQs(type, e), e.a||{});
      return `<li class="ps-ih"><b>${esc(e.seq)}</b>${b.length ? `<div class="ps-bits">${esc(b.join(' · '))}</div>` : ''}</li>`;
    }).join('');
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
        const b = bits(type.spiritQuestions, x);
        const ih = x.deal==='Yes' ? entriesHtml(ground, x.ih) : '';
        return `<li><b>${esc(x.name || 'Unnamed spirit')}</b>${b.length ? `<div class="ps-bits">${esc(b.join(' · '))}</div>` : ''}
          ${ih ? `<div class="ps-sub">${esc(ground.name)} for the ground</div><ul class="ps-list">${ih}</ul>` : ''}</li>`;
      }).join('');
      const tb = bits(type.testQuestions, d);
      return `${tb.length ? `<div class="ps-line">${esc(tb.join(' · '))}</div>` : ''}
        ${sp.length ? `<div class="ps-bits">${sp.length} spirit${sp.length>1?'s':''}, ${removed} removed</div>` : ''}
        ${lines ? `<ul class="ps-list">${lines}</ul>` : ''}`;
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
    return `<div class="ps-wrap ps-readonly">${list.map((s,i) => stepCardHtml(types, s, i, '')).join('')}</div>`;
  }

  // ---- filling in: one instance per Prayer steps question ---------------
  function mount(host, opts){
    const types = opts.types;
    const steps = Array.isArray(opts.steps) ? opts.steps : [];
    const ask = opts.confirm || (m => Promise.resolve(window.confirm(m)));
    let ed = null; // { index, draft, page:'cat'|'form' }
    let err = '';

    const getp = path => path.split('.').reduce((o,k) => o==null ? o : o[k], ed.draft);
    const setp = (path, v) => { const ks = path.split('.'), last = ks.pop(); ks.reduce((o,k) => o[k], ed.draft)[last] = v; };
    const scroller = () => host.closest('.modal') || document.scrollingElement;
    function rerender(after){
      const sc = scroller(), y = sc ? sc.scrollTop : 0;
      render();
      if(sc) sc.scrollTop = y;
      if(after) after();
    }
    const changed = () => { if(opts.onChange) opts.onChange(steps); };

    // field builders -----------------------------------------------------
    function field(base, x, a){
      const p = base + x.id, cur = a[x.id];
      const lab = `<span class="ps-label">${esc(x.label)}${x.required ? ' <span class="ps-req">required</span>' : ''}</span>`;
      if(x.type===YN || x.type==='choice'){
        return `<div class="ps-field">${lab}<div class="ps-seg${optsOf(x).length>2?' ps-wide':''}" role="group" aria-label="${esc(x.label)}">${optsOf(x).map(o =>
          `<button type="button" aria-pressed="${cur===o}" data-act="set" data-p="${esc(p)}" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div></div>`;
      }
      if(x.type==='checks'){
        const arr = Array.isArray(cur) ? cur : [];
        return `<div class="ps-field">${lab}<div class="ps-pills" role="group" aria-label="${esc(x.label)}">${optsOf(x).map(o =>
          `<button type="button" aria-pressed="${arr.includes(o)}" data-act="tog" data-p="${esc(p)}" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div></div>`;
      }
      if(x.type==='textarea') return `<label class="ps-field">${lab}<textarea rows="2" data-b="${esc(p)}" placeholder="${esc(x.placeholder||'')}">${esc(cur||'')}</textarea></label>`;
      return `<label class="ps-field">${lab}<input type="${x.type==='number'?'number':'text'}" ${x.type==='number'?'inputmode="decimal"':''} data-b="${esc(p)}" value="${esc(cur ?? '')}" placeholder="${esc(x.placeholder||'')}"></label>`;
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
      }).join('') + `<button type="button" class="ps-btn ps-secondary ps-block" data-act="addEntry" data-p="${esc(base)}">+ Add ${entries.length ? 'another' : 'a'} ${esc(type.name.toLowerCase())} sequence</button>`;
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
    function editorHtml(){
      const d = ed.draft, n = ed.index===null ? steps.length+1 : ed.index+1;
      const title = `<div class="ps-ed-head"><b>${ed.index===null ? 'Add step' : 'Edit step'} ${n}</b></div>`;
      if(ed.page==='cat'){
        return `<div class="ps-editor">${title}<div class="ps-crumb">What kind of ministry is this step?</div>
          <div class="ps-cats">${types.map(t => `<button type="button" class="ps-choice ps-cat-${esc(t.id)}" data-act="cat" data-v="${esc(t.id)}"><b>${esc(t.name)}</b>${t.hint ? `<small>${esc(t.hint)}</small>` : ''}</button>`).join('')}</div>
          <div class="ps-foot"><button type="button" class="ps-btn ps-secondary" data-act="cancel">Cancel</button></div></div>`;
      }
      const type = typeById(types, d.cat);
      let body = '';
      if(type.kind==='deliverance'){
        const dv = d.deliv;
        body = visibleQs(type.testQuestions, dv).map(x => field('deliv.', x, dv)).join('');
        if(dv.respond==='Yes'){
          body += `<div class="ps-label ps-gap">Spirit inventory</div>${dv.spirits.map((sp,i) => spiritCard(type, sp, i)).join('')}
            <button type="button" class="ps-btn ps-secondary ps-block" data-act="addSpirit">+ Add spirit</button>`;
        }
      } else body = entriesEditor('entries', type, d.entries);
      return `<div class="ps-editor ps-cat-${esc(d.cat)}">${title}
        <div class="ps-crumb"><span class="ps-catname">${esc(type.name)}</span> · <button type="button" class="ps-link ps-inline" data-act="changeCat">Change category</button></div>
        ${body}
        <label class="ps-field ps-gap"><span class="ps-label">Notes for this part of the session</span><textarea rows="2" data-b="notes">${esc(d.notes||'')}</textarea></label>
        ${err ? `<div class="ps-err" role="alert">${esc(err)}</div>` : ''}
        <div class="ps-foot"><button type="button" class="ps-btn ps-secondary" data-act="cancel">Cancel</button>
          <button type="button" class="ps-btn" data-act="commit">${ed.index===null ? 'Add this step' : 'Save step'}</button></div></div>`;
    }
    function render(){
      if(ed){ host.innerHTML = `<div class="ps-wrap">${editorHtml()}</div>`; return; }
      const actions = i => `<div class="ps-actions">
        <button type="button" class="ps-link" data-act="edit" data-i="${i}">Edit</button>
        ${i>0 ? `<button type="button" class="ps-link" data-act="move" data-i="${i}" data-d="-1">Move up</button>` : ''}
        ${i<steps.length-1 ? `<button type="button" class="ps-link" data-act="move" data-i="${i}" data-d="1">Move down</button>` : ''}
        <button type="button" class="ps-link ps-danger" data-act="remove" data-i="${i}">Remove</button></div>`;
      host.innerHTML = `<div class="ps-wrap">
        ${steps.length ? steps.map((s,i) => stepCardHtml(types, s, i, actions(i))).join('') : `<div class="ps-empty">No steps yet. Tap <b>Add step</b> each time you move into a new part of the session.</div>`}
        <button type="button" class="ps-btn ps-secondary ps-block" data-act="add">+ Add step</button></div>`;
    }
    function startDraft(cat){
      const t = typeById(types, cat);
      if(t.kind==='deliverance') return { cat, deliv:{ spirits:[] }, notes:'' };
      return { cat, entries:[{ seq:null, a:{} }], notes:'' };
    }

    host.addEventListener('input', e => {
      const el = e.target.closest('[data-b]');
      if(el && ed) setp(el.dataset.b, el.value);
    });
    host.addEventListener('click', async e => {
      const b = e.target.closest('button[data-act]');
      if(!b || !host.contains(b)) return;
      const act = b.dataset.act, p = b.dataset.p, i = +b.dataset.i;
      if(act==='add'){ ed = { index:null, page:'cat', draft:null }; err=''; return rerender(() => host.scrollIntoView({ block:'nearest' })); }
      if(act==='edit'){ ed = { index:i, page:'form', draft: clone(steps[i]) }; err='';
        const d = ed.draft;
        if(d.cat==='deliverance'){ d.deliv = d.deliv || { spirits:[] }; d.deliv.spirits = d.deliv.spirits || []; d.deliv.spirits.forEach(sp => { sp.ih = sp.ih||[]; if(sp.deal==='Yes') sp.ihDone = true; }); }
        else if(!(d.entries||[]).length) d.entries = [{ seq:null, a:{} }];
        return rerender(() => host.scrollIntoView({ block:'start' })); }
      if(act==='move'){ const d = +b.dataset.d; [steps[i], steps[i+d]] = [steps[i+d], steps[i]]; changed(); return rerender(); }
      if(act==='remove'){ if(await ask(`Remove step ${i+1}?`)){ steps.splice(i,1); changed(); rerender(); } return; }
      if(!ed) return;
      if(act==='cancel'){ ed = null; err=''; return rerender(() => host.scrollIntoView({ block:'nearest' })); }
      if(act==='cat'){
        const v = b.dataset.v;
        if(!ed.draft || ed.draft.cat!==v) ed.draft = Object.assign(startDraft(v), { notes: ed.draft ? ed.draft.notes : '' });
        ed.page = 'form'; err=''; return rerender(() => host.scrollIntoView({ block:'start' }));
      }
      if(act==='changeCat'){ ed.page = 'cat'; return rerender(() => host.scrollIntoView({ block:'start' })); }
      if(act==='set'){
        const v = b.dataset.v || null;
        setp(p, getp(p)===v && v!==null ? null : v);
        if(p==='deliv.respond' && v==='Yes' && !ed.draft.deliv.spirits.length) ed.draft.deliv.spirits.push({ ih:[] });
        const m = p.match(/^deliv\.spirits\.(\d+)\.deal$/);
        if(m){ const sp = ed.draft.deliv.spirits[+m[1]]; if(sp.deal==='Yes' && !(sp.ih||[]).length) sp.ih = [{ seq:null, a:{} }]; }
        return rerender();
      }
      if(act==='tog'){ const arr = Array.isArray(getp(p)) ? getp(p).slice() : []; const v = b.dataset.v, k = arr.indexOf(v); k<0 ? arr.push(v) : arr.splice(k,1); setp(p, arr); return rerender(); }
      if(act==='useOther'){ const v = String(getp(p+'.other')||'').trim(); if(v){ setp(p+'.seq', v); rerender(); } return; }
      if(act==='addEntry'){ getp(p).push({ seq:null, a:{} }); return rerender(); }
      if(act==='addSpirit'){ ed.draft.deliv.spirits.push({ ih:[] }); return rerender(); }
      if(act==='del'){ if(await ask(`Remove this ${b.dataset.what}?`)){ getp(p).splice(i,1); rerender(); } return; }
      if(act==='return'){
        ed.draft.deliv.spirits[i].ihDone = true;
        rerender(() => { const el = host.querySelector('#ps-sp-'+i); if(el){ const f = el.querySelectorAll('.ps-field'); (f[f.length-1]||el).scrollIntoView({ block:'center' }); } });
        return;
      }
      if(act==='commit'){
        err = stepProblem(types, ed.draft);
        if(err) return rerender(() => { const x = host.querySelector('.ps-err'); if(x) x.scrollIntoView({ block:'center' }); });
        const s = cleanStep(types, ed.draft);
        if(ed.index===null) steps.push(s); else steps[ed.index] = s;
        ed = null; changed(); rerender(() => host.scrollIntoView({ block:'nearest' }));
      }
    });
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
