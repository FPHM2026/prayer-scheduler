/* =========================================================================
   DEMO MODE - replaces Microsoft sign-in (MSAL) and Microsoft Graph/
   SharePoint with an in-memory fake, so the real admin app code runs
   unmodified against INVENTED sample data. Nothing leaves the browser,
   nothing is saved (a reload resets everything), and no real person's
   information is in this file - every name, number and note below is made
   up. Loaded in place of the MSAL <script> tag (see build-demo.ps1).
========================================================================= */
(function(){
  // ---- demo clock: the demo always pretends today is DEMO_TODAY, so the
  // monthly summary (which only counts 2027 onwards) has a few months of
  // sample data to show. The time of day is the real one.
  const RealDate = Date;
  const DEMO_TODAY = new RealDate(2027, 3, 15);          // Thursday, April 15, 2027
  const realMidnight = new RealDate(); realMidnight.setHours(0,0,0,0);
  const CLOCK_OFFSET = DEMO_TODAY.getTime() - realMidnight.getTime();
  class DemoDate extends RealDate {
    constructor(...a){ if(a.length) super(...a); else super(RealDate.now() + CLOCK_OFFSET); }
    static now(){ return RealDate.now() + CLOCK_OFFSET; }
  }
  window.Date = DemoDate;
  // Who the demo is signed in as: the admin (Scheduler) or a minister
  // (My FPHM copy, demo/my-fphm.html loads this with data-as="minister").
  const AS_MINISTER = !!(document.currentScript && document.currentScript.dataset.as==='minister');

  // ---- tiny seeded RNG so the sample data is the same on every load -----
  let seed = 20260930;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const pick = a => a[Math.floor(rnd()*a.length)];
  const pad = n => String(n).padStart(2,'0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  const dt = (d, hm) => `${iso(d)}T${hm}:00`;
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate()+n); return x; };

  const today = new Date(); today.setHours(0,0,0,0);
  const year = today.getFullYear();

  // ---- sample people (all invented) --------------------------------------
  const ministerSeed = [
    ['Grace Hamilton','Female'],['Daniel Okafor','Male'],['Miriam Chen','Female'],['Samuel Rivera','Male'],
    ['Ruth Anderson','Female'],['Joel Thompson','Male'],['Naomi Patel','Female'],['Caleb Brooks','Male'],
    ['Esther Kim','Female'],['Nathan Wright','Male'],['Priya Menon','Female'],['Marcus Lee','Male']
  ];
  const recipients = ['Alex Morgan','Jordan Blake','Taylor Quinn','Casey Rowe','Riley Stone','Morgan Ellis','Jamie Frost','Avery Cole','Parker Hale','Quinn Sutton','Rowan Pike','Sage Whitlock','Skylar Dunn','Reese Calloway','Emerson Vale','Harper Lowell','Finley Ash','Dakota Reyes','Logan Marsh','Peyton Hart','Cameron Boyd','Drew Sinclair','Blair Winters','Kendall Fox','Lane Holloway','Shea Barlow','Tatum Reid','Wren Castillo','Remy Delacroix','Arden Price','Sloane Mercer','Ellis Navarro','Marlow Grant','Sutton Beck','Hollis Crane','Lennox Pratt','Oakley Burke','Bellamy Shaw','Jules Archer','Nico Fairbanks','Kai Rutherford','Ari Whitaker','Sasha Lindgren','Devon Maddox','Corey Linden','Briar Kessler','Tristan Voss','Mara Ibsen','Zane Holt','Lark Donovan'];
  const locationNames = ['Chapel Room','Prayer Room A','Prayer Room B','Online (Zoom)'];

  const ministers = ministerSeed.map(([n,g],i)=>({
    id: 100+i,
    fields: { Title:n, Email:`${n.toLowerCase().replace(/[^a-z]+/g,'.')}@example.com`, Phone:`555-01${pad(i)}`, SignInEmail:`${n.toLowerCase().replace(/[^a-z]+/g,'.')}@demo.example`, Status: i===11?'Inactive':'Active', Gender:g, PrayerListAccess: i===0 }
  }));
  const mById = Object.fromEntries(ministers.map(m=>[m.id,m]));

  // ---- sessions -----------------------------------------------------------
  const sessions = [];
  let sid = 1000;
  const twoMinisters = (gender) => {
    const pool = ministers.filter(m=>m.fields.Status==='Active' && (!gender || m.fields.Gender===gender));
    const a = pick(pool); let b = pick(pool); while(b.id===a.id) b = pick(pool);
    return [a.id, b.id];
  };
  const addSession = (o) => {
    const id = sid++;
    const d = o.date;
    sessions.push({ id, createdDateTime: dt(addDays(d,-9),'09:00'), fields: Object.assign({
      Title: `${o.name} - ${iso(d)}`, RecipientName:o.name, RecipientContact:o.contact||'', RecipientGender:o.gender||'', GenderPreference:'Mixed',
      SessionDate: dt(d,o.start||'13:00'), SessionEndDate: dt(d,o.end||'14:30'),
      AssignedMinisterIDs:(o.team||[]).join(','), LeadMinisterIDs:(o.team||[])[0]||'',
      LocationName:o.loc||pick(locationNames), Notes:o.notes||'', ApptType:o.type||'First', Status:o.status||'Completed',
      PreviousSessionId:o.prev||null, WaCreated:!!o.wa, WaLink:o.wa?'https://example.com/chat-demo':'', WaNotified:!!o.wa,
      Priority:false, Contacted:false, ConfirmedMinisterIDs:o.confirmed||'', DeclinedMinisterIDs:o.declined||''
    }, o.extra||{}) });
    return id;
  };

  // Completed Freedom Sessions across the year so far (first + follow-ups)
  // (all in LAST year, so the Statistics tab has a year to compare with;
  // this year's Freedom Sessions are the hand-made set further down)
  const tuesdaysBefore = [];
  for(let d = new Date(year-1,0,5); d < new Date(year-1,11,1); d = addDays(d,1)) if(d.getDay()===2) tuesdaysBefore.push(new Date(d));
  const gendersOf = n => (n.charCodeAt(0)%2 ? 'Female':'Male');
  recipients.slice(0,36).forEach((name,i)=>{
    const g = gendersOf(name);
    const first = tuesdaysBefore[Math.floor(rnd()*tuesdaysBefore.length)];
    let prev = null; let d = first;
    const n = 1 + Math.floor(rnd()*3);
    for(let k=0;k<n && d < new Date(year-1,11,20);k++){
      prev = addSession({ name, gender:g, contact:`${name.split(' ')[0].toLowerCase()}@example.com`, date:d, team:twoMinisters(), type:k===0?'First':'Follow-up', prev, wa:rnd()>0.4, notes:k===0?'Requested prayer for a season of change.':'Follow-up conversation.' });
      d = addDays(d, 7*(2+Math.floor(rnd()*3)));
    }
  });
  // Sunday Drop-In (4th Sunday) + Training, completed
  for(let mm=0;mm<12+today.getMonth()+1;mm++){
    const m = mm%12, yr = mm<12 ? year-1 : year;
    const d = new Date(yr,m,1); while(d.getDay()!==0) d.setDate(d.getDate()+1); d.setDate(d.getDate()+21);
    if(d < today) addSession({ name:'Sunday Drop-In', date:d, team:twoMinisters(), type:'Drop-in', start:'17:00', end:'19:00', loc:'Chapel Room', extra:{ Attendees: 6+Math.floor(rnd()*9), AttendeesProvisional:false } });
    const t = addDays(new Date(yr,m,1), 9+Math.floor(rnd()*10));
    if(t < today && m%2===0) addSession({ name:'Training', date:t, team:twoMinisters(), type:'Training', start:'18:30', end:'20:00', loc:'Prayer Room A' });
  }

  // Upcoming scheduled sessions (some confirmed / declined by ministers)
  const upcoming = [];
  [3,5,8,10].forEach((off,i)=>{
    let d = addDays(today, off); while(d.getDay()!==2) d = addDays(d,1);
    const team = twoMinisters();
    const name = recipients[36+i];
    const id = addSession({ name, gender:gendersOf(name), contact:`${name.split(' ')[0].toLowerCase()}@example.com`, date:d, team, status:'Scheduled', wa:true,
      notes:'First session booked from the waiting list.', confirmed: i===0?String(team[0]):(i===1?team.join(','):''), declined: i===2?String(team[1]):'' });
    upcoming.push({ id, date:d, team });
  });

  // Waiting list (some priority / contacted)
  const waiting = [];
  [40,41,42,43,44].forEach((ri,i)=>{
    const name = recipients[ri]; const d = addDays(today, -4 - i*5);
    const id = addSession({ name, gender:gendersOf(name), contact:`${name.split(' ')[0].toLowerCase()}@example.com`, date:d, status:'Waiting', type:'First', notes:i===1?'Prefers an evening time.':'', extra:{ SessionDate:null, SessionEndDate:null, LocationName:'', AssignedMinisterIDs:'', LeadMinisterIDs:'', Priority:i===0, Contacted:i===2 } });
    sessions[sessions.length-1].createdDateTime = dt(d,'10:00');
    waiting.push(id);
  });

  // ---- planning slots (next three Tuesdays) -------------------------------
  const slots = []; let slid = 3000;
  for(let w=0; w<3; w++){
    let d = addDays(today, 1 + w*7); while(d.getDay()!==2) d = addDays(d,1);
    for(let k=0;k<3;k++) slots.push({ id: slid++, fields:{ SlotDate: dt(d,'00:00'), StartTime: k===0?'13:00':(k===1?'14:00':'18:00'), EndTime: k===0?'14:00':(k===1?'15:00':'19:00'), Status:'Open', ClaimedWaitingId:null, ClaimedDate:null, ProposedMinisterIDs:'', ProposedLeadIDs:'', LinkedSessionId:null, Notes:'' } });
  }
  // one tentative claim and one booked slot, so every state shows up
  Object.assign(slots[1].fields, { Status:'Tentative', ClaimedWaitingId:waiting[1], ClaimedDate:dt(today,'09:00'), ProposedMinisterIDs:'100,101', ProposedLeadIDs:'100' });
  Object.assign(slots[3].fields, { Status:'Booked', LinkedSessionId:upcoming[0].id, ProposedMinisterIDs:upcoming[0].team.join(','), ProposedLeadIDs:String(upcoming[0].team[0]), SlotDate: dt(upcoming[0].date,'00:00') });

  // ---- blackout dates ----------------------------------------------------
  const blackouts = [
    { id:4000, createdDateTime: dt(addDays(today,-10),'08:00'), createdBy:{user:{email:ministers[0].fields.SignInEmail}}, fields:{ Title:ministers[0].fields.Title, BlackoutDate: dt(addDays(today,6),'00:00'), EndDate: dt(addDays(today,13),'00:00'), Notes:'Family trip' } },
    { id:4001, createdDateTime: dt(addDays(today,-8),'08:00'), createdBy:{user:{email:ministers[3].fields.SignInEmail}}, fields:{ Title:ministers[3].fields.Title, BlackoutDate: dt(addDays(today,9),'00:00'), EndDate:null, Notes:'Work conference' } },
    { id:4002, createdDateTime: dt(addDays(today,-3),'08:00'), createdBy:{user:{email:'admin@demo.example'}}, fields:{ Title:ministers[5].fields.Title, BlackoutDate: dt(addDays(today,16),'00:00'), EndDate:null, Notes:'Church closed (holiday)' } }
  ];

  // ---- intake forms (invented answers) -----------------------------------
  const intake = []; let iid = 5000;
  const mkIntake = (name, status, daysAgo) => {
    const id = iid++;
    const email = `${name.split(' ')[0].toLowerCase()}@example.com`;
    intake.push({ id, createdDateTime: dt(addDays(today,-daysAgo),'11:00'), fields:{ Title:name, Token:`demo-${id}`, RecipientName:name, RecipientEmail:email, Status:status,
      SubmittedAt: status==='InProgress' ? null : dt(addDays(today,-daysAgo),'11:30'),
      ResponsesJSON: JSON.stringify({ name, email, age:'30-39' }), SignatureDataUrl:'' } });
    return id;
  };
  const linkA = mkIntake(sessions.find(s=>s.fields.Status==='Scheduled').fields.RecipientName,'Submitted',6);
  sessions.find(s=>s.fields.Status==='Scheduled').fields.IntakeResponseId = linkA;
  mkIntake(recipients[41],'Submitted',5);
  // Two waiting people have their submitted form linked (Waiting List); the
  // rest have none linked yet (Pre-Intake), one of them already sent the link.
  sessions.find(s=>s.id===waiting[2]).fields.IntakeResponseId = mkIntake(recipients[42],'Submitted',3);
  sessions.find(s=>s.id===waiting[3]).fields.IntakeResponseId = mkIntake(recipients[43],'Submitted',2);
  sessions.find(s=>s.id===waiting[4]).fields.IntakeLinkSentAt = dt(addDays(today,-1),'15:00');
  mkIntake(recipients[44],'InProgress',1); mkIntake(recipients[45],'InProgress',2); mkIntake(recipients[46],'Submitted',60);
  intake[intake.length-1].fields.Status = 'Archived';
  // Two submitted forms for people who have only completed sessions, not
  // linked yet, to try linking from Past > By recipient or Intake Forms >
  // To link: one under the same name, one under a different first name.
  mkIntake(recipients[3],'Submitted',40);
  mkIntake('Sam ' + recipients[7].split(' ').slice(1).join(' '),'Submitted',35);

  // ---- 2027 monthly-summary sample (Part 2 of Peter's spec) -------------
  // Hand-made people so "Prayer asked for and received" on the Statistics
  // tab has every case to look at: old and new church answers, each
  // Creekside campus, another church, no church, no intake form, sex not
  // recorded, follow-ups linked by PreviousSessionId (and one that isn't,
  // found by name), someone whose first session was last year, no intake
  // call, "unsure", no session notes, and all three deliverance outcomes.
  // Most sessions have Grace Hamilton (the My FPHM demo minister) on them.
  const notesSchemaDemo = { SECTIONS: [ { id:'sessionnotes', title:'Session notes', questions: [
    { id:'need', type:'textarea', label:'Main prayer need', required:false },
    { id:'steps', type:'steps', label:'Prayer steps', required:false } ] } ] };
  const REQUEST_OPTS = ['Inner healing','Physical healing','Deliverance','Unsure / not discussed'];
  const callSchemaDemo = { SECTIONS: [ { id:'call', title:'Intake call', questions: [
    { id:'request', type:'checkboxes', label:'What prayer is the person asking for?', required:true, locked:true, reportKey:'request', pmVisible:true, options: REQUEST_OPTS },
    { id:'callSummary', type:'textarea', label:'What they shared on the call', required:false, pmVisible:true },
    { id:'adminNote', type:'textarea', label:'Admin-only note', required:false } ] } ] };
  const notes = []; let nid = 8500;
  const stepInner = (...seqs) => ({ cat:'inner', ih: seqs.map(s=>({ seq:s, effect:'Yes' })), notes:'' });
  const stepPhys = s => ({ cat:'physical', seq:s, effect:'Some', notes:'' });
  // outcome: 'none' (no spirit responded), 'all' (every spirit removed), 'some' (one not removed)
  const stepDeliv = (outcome, ground) => ({ cat:'deliverance', notes:'', deliv: outcome==='none'
    ? { test:'Yes', testHow:['HS prompt'], respond:'No', spirits:[] }
    : { test:'Yes', testHow:["Reimer ?'s"], respond:'Yes', spirits:[
        Object.assign({ name:'Fear', underlings:'No', leader:'No', func:'Keeps them from trusting', manif:'No' },
          ground ? { ground:'Yes', groundWhy:['Trauma'], deal:'Yes', ih:[{ seq:'Healing a memory', how:['Presenting Jesus'], pjSaw:'Yes', effect:'Yes' }], ihDone:true } : { ground:'No' },
          { removed:'Yes' }),
        ...(outcome==='some' ? [{ name:'Rejection', underlings:'Yes', howMany:'Several', leader:'No', ground:'Yes', groundWhy:['Unforgiveness'], deal:'No', dealDetails:'Time ran out; to continue next session', removed:'No', manif:'Yes', manifDetails:'Coughing' }] : [])
      ] } });
  // Same rule as notesReceived() in the app.
  const received = steps => {
    const deliv = steps.filter(s=>s.cat==='deliverance');
    const spirits = [].concat(...deliv.map(s=>s.deliv.spirits||[]));
    const iwd = spirits.some(sp=>sp.ground==='Yes' && sp.deal==='Yes' && (sp.ih||[]).length>0);
    let out = null;
    if(deliv.length){ const resp = deliv.some(s=>s.deliv.respond==='Yes'); out = !resp ? 'noResponse' : (spirits.length && spirits.every(sp=>sp.removed==='Yes')) ? 'allRemoved' : 'someNotRemoved'; }
    const has = c => steps.some(s=>s.cat===c);
    return { inner: has('inner')||iwd, physical: has('physical'), deliverance: has('deliverance'), other: has('other'), innerWithinDeliverance: iwd, deliveranceOutcome: out };
  };
  const nameOfM = id => mById[id] ? mById[id].fields.Title : '';
  const addNotes = (sessionId, need, steps) => {
    const s = sessions.find(x=>x.id===sessionId).fields;
    const team = s.AssignedMinisterIDs.split(',').map(Number);
    notes.push({ id: nid++, fields:{ Title:`${s.RecipientName} — ${s.SessionDate.slice(0,10)}`, SessionId: sessionId, NotesJSON: JSON.stringify({
      type:'FPHMSessionNotes', formVersion:1, savedAt: s.SessionDate.slice(0,10)+'T20:00:00.000Z',
      session:{ id:sessionId, recipName:s.RecipientName, date:s.SessionDate.slice(0,10), time:s.SessionDate.slice(11,16), endTime:s.SessionEndDate.slice(11,16),
        lead: nameOfM(team[0]), ministers: team.map((id,i)=>({ name:nameOfM(id), role: i===0?'Lead':'Support' })) },
      schema: notesSchemaDemo, answers:{ need, steps }, steps, received: received(steps) }) } });
  };
  const addCall = (sessionId, name, ticks, summary, savedISO) => {
    notes.push({ id: nid++, fields:{ Title:`Intake call — ${name}`, SessionId: sessionId, NotesJSON: JSON.stringify({
      type:'FPHMIntakeCallNotes', formVersion:1, savedAt: savedISO+'T15:00:00.000Z', session:{ id:sessionId, recipName:name },
      schema: callSchemaDemo, answers:{ request: ticks, callSummary: summary, adminNote:'Prefers a weekday afternoon.' } }) } });
  };
  // church: { whatChurch, attendsChurch } as stored; null = no intake form
  const addForm = (name, church, submittedISO) => {
    const id = iid++;
    const email = `${name.split(' ')[0].toLowerCase()}@example.com`;
    intake.push({ id, createdDateTime: submittedISO+'T10:00:00', fields:{ Title:name, Token:`demo-${id}`, RecipientName:name, RecipientEmail:email, Status:'Submitted',
      SubmittedAt: submittedISO+'T10:30:00', SignatureDataUrl:'',
      ResponsesJSON: JSON.stringify(Object.assign({ name, email, age:'40-49' }, church)) } });
    return id;
  };
  const D = (y,m,d) => new Date(y,m-1,d);
  const G = 100;                                   // Grace Hamilton
  const CH = {
    waterloo:{ whatChurch:'Creekside – Waterloo' }, east:{ whatChurch:'Creekside – Kitchener East' }, south:{ whatChurch:'Creekside – Kitchener South' },
    chatham:{ whatChurch:'Creekside – Chatham' }, online:{ whatChurch:'Creekside – Online' },
    other:n=>({ whatChurch:'Another church', attendsChurch:n }), none:{ whatChurch:'I don’t currently attend a church' },
    oldCreek:n=>({ attendsChurch:'Yes', whatChurch:n }), oldOther:n=>({ attendsChurch:'Yes', whatChurch:n }), oldNo:{ attendsChurch:'No' },
    noAnswer:{}
  };
  // One person: sessions [date, team, notes?] in order; link:false leaves
  // PreviousSessionId blank (an older record the report finds by name).
  // formOn = which session the intake form is linked to (index, default 0).
  const person = o => {
    let prev = null; const ids = [];
    const formId = o.church ? addForm(o.name, o.church, iso(addDays(o.sessions[0][0], -20))) : null;
    o.sessions.forEach(([d, team, n, status], k)=>{
      const id = addSession({ name:o.name, gender:o.gender||'', contact:`${o.name.split(' ')[0].toLowerCase()}@example.com`, date:d, team,
        type: k===0?'First':'Follow-up', prev: o.link===false ? null : prev, status: status||'Completed', wa:true,
        notes: k===0 ? 'Booked from the waiting list.' : 'Follow-up.' });
      if(formId && k===(o.formOn||0)) sessions.find(s=>s.id===id).fields.IntakeResponseId = formId;
      if(n) addNotes(id, o.need, n);
      prev = id; ids.push(id);
    });
    if(o.asked) addCall(ids[0], o.name, o.asked, o.said||'Shared what they are hoping for from prayer.', iso(addDays(o.sessions[0][0], -14)));
    return ids;
  };
  const Y = 2027;
  person({ name:'Lena Hartwell', gender:'Female', church:CH.waterloo, asked:['Inner healing'], need:'Grief after losing her father',
    sessions:[ [D(Y,1,12),[G,101],[stepInner('Grief','Forgiveness')]], [D(Y,2,9),[G,101],[stepInner('Healing a memory')]], [D(Y,3,9),[G,101],[stepInner('Breaking agreements with lies'), stepPhys('Prayer for healing')]], [addDays(today,5),[G,101],null,'Scheduled'] ] });
  person({ name:'Owen Calder', gender:'Male', church:CH.east, asked:['Inner healing','Deliverance'], need:'Anger and fear since a car accident',
    sessions:[ [D(Y,1,19),[101,G],[stepInner('Healing a memory')]], [D(Y,3,16),[101,G],[stepDeliv('all', true)]], [D(Y,4,6),[101,G],null] ] });
  person({ name:'Nadia Forsythe', gender:'Female', church:CH.online, asked:['Physical healing'], need:'Chronic back pain',
    sessions:[ [D(Y,3,2),[G,102],[stepPhys('Speaking to the body')]] ] });
  person({ name:'Tobias Wren', gender:'Male', church:CH.other('Grace Community Church'), formOn:1, asked:['Deliverance'], need:'Oppression and nightmares',
    sessions:[ [D(Y,2,2),[103,G],[stepDeliv('none')]], [D(Y,3,23),[103,G],[stepDeliv('some')]] ] });
  person({ name:'Imogen Vance', gender:'Female', church:CH.none, asked:['Unsure / not discussed'], need:'Not sure yet; wants to feel closer to God',
    sessions:[ [D(Y,3,30),[G,104],[stepInner('Repentance')]] ] });
  // First session last year: a returning person in 2027.
  person({ name:'Harvey Lyle', gender:'Male', church:CH.oldCreek('Creekside Church'), asked:['Inner healing','Physical healing'], need:'Shame from childhood, and migraines',
    sessions:[ [D(Y-1,11,10),[G,105],null], [D(Y,3,3),[G,105],[stepInner('Breaking agreement with inner vows'), stepPhys('Prayer for healing')]] ] });
  person({ name:'Celeste Moreau', gender:'Female', church:CH.oldOther("St. Andrew's Presbyterian"), asked:['Physical healing','Deliverance'], need:'Fear, and a knee injury',
    sessions:[ [D(Y,3,10),[106,G],[stepDeliv('all', false)]] ] });
  person({ name:'Felix Garrow', gender:'Male', church:CH.oldNo, asked:[], said:'Call was short; didn\'t say what kind of prayer.', need:'',
    sessions:[ [D(Y,3,17),[G,107],null] ] });
  person({ name:'Rosalind Ashby', gender:'', church:null, asked:null, need:'Loneliness',
    sessions:[ [D(Y,3,24),[G,108],[stepInner('Healing a memory','Forgiveness')]] ] });
  person({ name:'Milo Brandt', gender:'Male', church:CH.south, link:false, asked:['Inner healing'], need:'Bitterness towards a former employer',
    sessions:[ [D(Y,1,5),[G,109],[stepInner('Forgiveness')]], [D(Y,1,26),[G,109],[stepInner('Breaking a soul-tie')]] ] });
  person({ name:'Greta Solberg', gender:'Female', church:CH.chatham, asked:['Inner healing','Physical healing','Deliverance'], need:'Panic attacks, past abuse and stomach pain',
    sessions:[ [D(Y,2,16),[102,G],[stepInner('Healing a memory'), stepDeliv('some', true)]], [D(Y,3,31),[102,G],[stepPhys('Prayer for healing'), stepDeliv('all', false)]] ] });
  person({ name:'Jasper Quill', gender:'Male', church:CH.noAnswer, asked:['Physical healing'], need:'Tinnitus',
    sessions:[ [D(Y,2,23),[G,103],[stepPhys('Speaking to the body')]] ] });
  person({ name:'Elsie Marlowe', gender:'Female', church:CH.oldCreek('creekside kitchener'), asked:['Deliverance'], need:'Heaviness and intrusive thoughts',
    sessions:[ [D(Y,3,18),[104,G],[stepDeliv('none'), stepInner('Breaking a curse')]] ] });
  person({ name:'Wesley Harrow', gender:'Male', church:CH.other('Riverside Baptist'), asked:['Inner healing','Deliverance'], need:'Addiction and shame',
    sessions:[ [D(Y,2,9),[105,106],[stepInner('Repentance'), stepDeliv('all', true)]], [D(Y,3,9),[105,106],[stepInner('Healing a memory')]] ] });

  // Phone-notification devices (one per device; the Prayer Ministers tab
  // shows On / Check / Off from these). Some ministers have none.
  const pushSeed = [[0,'iPhone',0],[0,'iPad',6],[1,'Android phone',1],[3,'iPhone',150],[4,'Android phone',2,true],[5,'iPhone',0],[7,'Windows PC',3],[8,'iPhone',9],[8,'Android phone',120]];
  const pushSubs = pushSeed.filter(([mi])=>ministers[mi]).map(([mi,device,daysAgo,blocked],i)=>({ id:8000+i,
    fields:{ Title: ministers[mi].fields.Title, MinisterId: ministers[mi].id,
      SubscriptionJSON: JSON.stringify({ endpoint:`https://push.demo.example/${i}`, keys:{p256dh:'x',auth:'y'}, device, lastSeen: dt(addDays(today,-daysAgo),'09:00'), blocked: !!blocked }) } }));

  const lists = {
    PushSubscriptions: pushSubs,
    PrayerMinisters: ministers,
    PrayerSessions: sessions,
    BlackoutDates: blackouts,
    Locations: locationNames.map((n,i)=>({ id:2000+i, fields:{ Title:n } })),
    PlanningSlots: slots,
    TimeWindows: [
      { id:6000, fields:{ Title:'Tuesday', Kind:'Weekday', DayOfWeek:2, StartTime:'13:00', EndTime:'15:00', LocationName:'' } },
      { id:6001, fields:{ Title:'Drop-In', Kind:'DropIn', DayOfWeek:null, StartTime:'17:00', EndTime:'19:00', LocationName:'Chapel Room' } },
      { id:6002, fields:{ Title:'Default Location', Kind:'DefaultLocation', DayOfWeek:null, StartTime:'', EndTime:'', LocationName:'Chapel Room' } }
    ],
    ReportNotes: [],
    SessionNotesSchema: [
      { id:7100, fields:{ Title:'Current', SchemaVersion:3, SchemaJSON: JSON.stringify(notesSchemaDemo) } },
      { id:7101, fields:{ Title:'intakecall', SchemaVersion:2, SchemaJSON: JSON.stringify(callSchemaDemo) } } ],
    SessionNotes: notes,
    IntakeResponses: intake,
    IntakeFormSchema: [ { id:7000, fields:{ Title:'schema', SchemaVersion:1, get SchemaJSON(){ return JSON.stringify(window.FPHM_INTAKE_CONFIG); } } } ]
  };
  const listIdByName = Object.fromEntries(Object.keys(lists).map((n,i)=>[n,'list-'+n]));
  let nextId = 9000;

  // ---- fake fetch: Graph -> in-memory lists; other hosts -> harmless ok ---
  const realFetch = window.fetch.bind(window);
  const json = (obj, status=200) => Promise.resolve(new Response(status===204?null:JSON.stringify(obj), { status, headers:{'Content-Type':'application/json'} }));
  window.fetch = function(url, opts){
    const u = String(url);
    const method = ((opts && opts.method) || 'GET').toUpperCase();
    if(u.startsWith('https://graph.microsoft.com/v1.0')){
      const path = decodeURIComponent(u.slice('https://graph.microsoft.com/v1.0'.length));
      let m;
      if((m = path.match(/^\/sites\/[^/]+:\/.+$/))) return json({ id:'demo-site' });
      if(/^\/sites\/demo-site\/lists\?/.test(path)) return json({ value: Object.keys(lists).map(n=>({ id:listIdByName[n], displayName:n })) });
      // Hand-made columns the app checks for before using them.
      if(/^\/sites\/demo-site\/lists\/list-\w+\/columns/.test(path)) return json({ value: ['PrayerListAccess','PrayerListPrivate','Attendees','AttendeesProvisional','IntakeLinkSentAt','AppNotifiedAt'].map(name=>({ name })) });
      if((m = path.match(/^\/sites\/demo-site\/lists\/list-(\w+)\/items\?/)) && method==='GET'){
        return json({ value: lists[m[1]].map(it=>({ id:String(it.id), createdDateTime: it.createdDateTime||'2026-01-02T09:00:00Z', createdBy: it.createdBy||{user:{email:'admin@demo.example'}}, fields: it.fields })) });
      }
      if((m = path.match(/^\/sites\/demo-site\/lists\/list-(\w+)\/items$/)) && method==='POST'){
        const body = JSON.parse(opts.body); const id = nextId++;
        lists[m[1]].push({ id, createdDateTime:new Date().toISOString(), fields: body.fields });
        return json({ id:String(id) }, 201);
      }
      if((m = path.match(/^\/sites\/demo-site\/lists\/list-(\w+)\/items\/(\d+)\/fields$/)) && method==='PATCH'){
        const it = lists[m[1]].find(x=>String(x.id)===m[2]); if(it) Object.assign(it.fields, JSON.parse(opts.body));
        return json(it ? it.fields : {});
      }
      if((m = path.match(/^\/sites\/demo-site\/lists\/list-(\w+)\/items\/(\d+)$/)) && method==='DELETE'){
        const arr = lists[m[1]]; const ix = arr.findIndex(x=>String(x.id)===m[2]); if(ix>=0) arr.splice(ix,1);
        return json(null, 204);
      }
      // account creation / group membership etc: pretend it worked
      return method==='DELETE' || /\/\$ref$/.test(path) ? json(null,204) : json({ id:'demo-user' });
    }
    if(/\/api\/messages\/list$/.test(u)) return json({ messages: demoMessages });
    if(/^https?:\/\//.test(u) && !u.startsWith(location.origin) && !/fonts\.(googleapis|gstatic)\.com|cdn\./.test(u)) return json({ ok:true, messages:[] });
    return realFetch(url, opts);
  };

  // My FPHM's Messages tab (invented notices for Grace Hamilton)
  const lenaNext = sessions.filter(s=>s.fields.RecipientName==='Lena Hartwell' && s.fields.Status==='Scheduled')[0];
  const demoMessages = AS_MINISTER && lenaNext ? [
    { id:'m1', title:'Session booked', body:`Lena Hartwell · ${new Date(lenaNext.fields.SessionDate).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})}, 1:00 PM`, read:false, created: dt(addDays(today,-1),'16:10'), sessionId: lenaNext.id },
    { id:'m2', title:'Session time changed', body:'Owen Calder · Tue Apr 6, 2:00 PM', read:true, created: dt(addDays(today,-12),'09:30'), sessionId: null }
  ] : [];

  // ---- fake MSAL: always "signed in" as an invented admin (or, in the My
  // FPHM copy, as the invented minister Grace Hamilton) ----------------------
  const demoAccount = AS_MINISTER
    ? { homeAccountId:'demo', environment:'demo', tenantId:'demo', username:ministers[0].fields.SignInEmail, localAccountId:'demo', name:ministers[0].fields.Title }
    : { homeAccountId:'demo', environment:'demo', tenantId:'demo', username:'admin@demo.example', localAccountId:'demo', name:'Demo Admin' };
  let active = demoAccount, signedIn = true;
  window.msal = { PublicClientApplication: function(){
    return {
      initialize: () => Promise.resolve(),
      getAllAccounts: () => signedIn ? [demoAccount] : [],
      getActiveAccount: () => signedIn ? active : null,
      setActiveAccount: a => { active = a; },
      acquireTokenSilent: () => Promise.resolve({ accessToken:'demo-token', account:demoAccount }),
      acquireTokenPopup: () => Promise.resolve({ accessToken:'demo-token', account:demoAccount }),
      loginPopup: () => { signedIn = true; return Promise.resolve({ account:demoAccount, accessToken:'demo-token' }); },
      logoutPopup: () => { signedIn = false; return Promise.resolve(); },
      clearCache: () => Promise.resolve()
    };
  } };
  // Switch User reloads the page, which resets the demo - nothing to keep.
})();
