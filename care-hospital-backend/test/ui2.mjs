// Renders the patient page and the public page with a stand-in database, in all three languages.
// Run: node test/ui2.mjs
import { JSDOM, VirtualConsole } from 'jsdom';
import fs from 'node:fs';
const read = f => fs.readFileSync(new URL('../site/' + f, import.meta.url), 'utf8');
let pass = 0, fail = 0;
const t = (name, cond, extra) => { cond ? (pass++, console.log('  ok  ', name)) : (fail++, console.log('  FAIL', name, extra || '')); };
const XSS = '<img src=x onerror=window.__pwn=1>';
const sleep = ms => new Promise(r => setTimeout(r, ms));

function stub(state) {
  return `window.CARE_CONFIG={url:"https://x.supabase.co",key:"anon"};
  window.__calls=[];
  window.supabase={createClient:function(){
    var cb=null, S=${JSON.stringify(state)};
    var D={ my_profile:S.profile, my_appointments:S.appts, my_payments:S.pays, my_notifications:S.msgs, doctor_slots:[{slot:"10:00:00",free:true},{slot:"10:30:00",free:false}],
            my_receipt:S.receipt, booking_lookup:S.lookup, patient_book:{id:9,ref:"CMH261201-AAAAAA"}, book_appointment_v2:{id:9,ref:"CMH261201-BBBBBB",fee:500,pay_online:true} };
    var q={select:function(){return q},eq:function(){return q},order:function(){return Promise.resolve({data:S.doctors,error:null})}};
    return { auth:{ onAuthStateChange:function(f){cb=f; setTimeout(function(){f("INITIAL_SESSION", S.session)},0)}, signInWithOtp:function(a){window.__calls.push(["otp",a]);return Promise.resolve({error:null})},
               verifyOtp:function(){return Promise.resolve({error:null})}, signOut:function(){cb("SIGNED_OUT",null)} },
             rpc:function(n,a){window.__calls.push([n,a]); return Promise.resolve(n in D?{data:D[n],error:null}:{data:null,error:{message:"function not found in schema"}})},
             from:function(){return q} };
  }};`;
}
function page(file, state, lang) {
  let html = read(file);
  html = html.replace(/<script src="https:\/\/cdn\.jsdelivr\.net[^"]*"><\/script>/, `<script>${stub(state)}</script>`)
             .replace('<script src="config.js"></script>', '')
             .replace('<script src="i18n.js"></script>', `<script>try{localStorage.setItem("care_lang","${lang}")}catch(e){}</script><script>${read('i18n.js')}</script>`)
             .replace('<script src="chat.js"></script>', `<script>${read('chat.js')}</script>`);
  const errors = []; const vc = new VirtualConsole(); vc.on('jsdomError', e => errors.push(String(e.message || e))); vc.on('error', e => errors.push(String(e)));
  const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'https://care.example/' + file, pretendToBeVisual: true, virtualConsole: vc });
  dom.window.fetch = () => Promise.resolve({ status: 200, json: () => Promise.resolve({ success: true, data: { reply: 'Reply ' + XSS, emergency: true } }) });
  return { dom, errors, doc: dom.window.document, win: dom.window };
}
const doctors = [{ id: 1, name: 'Dr. A ' + XSS, speciality: 'ENT', timing: 'Mon–Sat: 8–9 pm', fee: 500, qualification: 'MS' }, { id: 2, name: 'Dr. B', speciality: 'Urology', timing: 'by appointment', fee: 0, qualification: '' }];
const full = { session: { access_token: 'tok', user: { id: 'u1' } }, doctors,
  profile: { id: 1, full_name: 'Asha ' + XSS, phone: '9820011111', lang: 'en', notify_channel: 'whatsapp', comm_consent: true },
  appts: [{ id: 5, booking_ref: 'CMH261201-ABC123', doctor_id: 1, doctor: 'Dr. A ' + XSS, speciality: 'ENT', appt_date: '2026-12-05', appt_time: '10:00 am', status: 'confirmed', fee: 500, payment_status: 'unpaid', can_change: true, can_pay: true },
          { id: 4, booking_ref: 'CMH261120-ZZZ999', doctor_id: 2, doctor: 'Dr. B', speciality: 'Urology', appt_date: '2026-11-20', appt_time: null, status: 'checked_out', fee: 0, payment_status: 'unpaid', can_change: false, can_pay: false }],
  pays: [{ at: '2026-11-20T10:00:00Z', kind: 'payment', amount: 300, mode: 'online', bill_no: 'CMH-2611-00007', bill_id: 7, booking_ref: 'CMH261120-ZZZ999' }],
  msgs: [{ created_at: '2026-11-19T10:00:00Z', type: 'confirmed', channel: 'whatsapp', message: 'Confirmed ' + XSS, status: 'sent' }],
  receipt: { bill_no: 'CMH-2611-00007', date: '2026-11-20T10:00:00Z', patient: 'Asha', doctor: 'Dr. B', total: 300, paid: 300, due: 0, items: [{ description: 'Consultation ' + XSS, qty: 1, rate: 300, amount: 300 }], payments: [] },
  lookup: { ref: 'CMH261201-ABC123', doctor: 'Dr. A ' + XSS, speciality: 'ENT', date: '2026-12-05', time: '10:00 am', status: 'requested', fee: 500, payment_status: 'unpaid' } };
const clean = p => !p.win.__pwn && !p.doc.querySelector('#app img, .cbot img, #grid img, #bookRes img');
const click = (p, text) => { const b = [...p.doc.querySelectorAll('button')].find(x => x.textContent.trim() === text); if (!b) throw new Error('no button ' + text); b.click(); };

console.log('patient page');
for (const lang of ['en', 'hi', 'mr']) {
  const words = { en: ['Appointments', 'Book', 'Payments', 'Messages', 'My details', 'Confirmed', 'Pay fee online'], hi: ['अपॉइंटमेंट', 'बुक करें', 'भुगतान', 'संदेश', 'मेरी जानकारी', 'कन्फर्म', 'फ़ीस ऑनलाइन भरें'], mr: ['अपॉइंटमेंट', 'बुक करा', 'पेमेंट', 'संदेश', 'माझी माहिती', 'कन्फर्म', 'फी ऑनलाइन भरा'] }[lang];
  const p = page('patient.html', full, lang); await sleep(60);
  const txt = () => p.doc.getElementById('app').textContent;
  t(`[${lang}] appointments list shows both visits, in this language`, txt().includes('CMH261201-ABC123') && txt().includes('CMH261120-ZZZ999') && words.slice(0, 5).every(w => txt().includes(w)) && txt().includes(words[5]) && txt().includes(words[6]), txt().slice(0, 200));
  t(`[${lang}] names are shown as text, never run as code`, clean(p) && txt().includes(XSS));
  t(`[${lang}] past visit has no cancel / pay buttons`, p.doc.querySelectorAll('.card .acts').length === 1);
  click(p, words[1]); await sleep(40);
  t(`[${lang}] booking form lists specialities`, p.doc.querySelectorAll('#bs option').length === 3 && clean(p));
  p.doc.getElementById('bs').value = 'ENT'; p.doc.getElementById('bs').dispatchEvent(new p.win.Event('change')); p.doc.getElementById('bd').value = '1'; p.doc.getElementById('bd').dispatchEvent(new p.win.Event('change')); await sleep(30);
  t(`[${lang}] only free times offered`, [...p.doc.querySelectorAll('#bl option')].length === 2);
  click(p, words[2]); await sleep(40);
  t(`[${lang}] payments table`, txt().includes('CMH-2611-00007') && txt().includes('₹300'));
  p.doc.querySelector('#app table button').click(); await sleep(40);
  t(`[${lang}] receipt opens, item text is safe`, txt().includes('Consultation') && clean(p));
  click(p, words[3]); await sleep(40);
  t(`[${lang}] messages`, txt().includes('Confirmed') && clean(p));
  click(p, words[4]); await sleep(40);
  t(`[${lang}] details form, phone locked`, p.doc.getElementById('pp').disabled === true && p.doc.getElementById('pn').value.startsWith('Asha'));
  t(`[${lang}] no script errors`, p.errors.length === 0, p.errors.join(' | ').slice(0, 300));
}
{
  const p = page('patient.html', { ...full, session: null }, 'hi'); await sleep(60);
  t('signed out: email sign-in and booking finder shown', !!p.doc.getElementById('em') && !!p.doc.getElementById('rf') && p.doc.getElementById('app').textContent.includes('ईमेल'));
  p.doc.getElementById('em').value = 'a@b.co'; p.doc.querySelector('#app form').dispatchEvent(new p.win.Event('submit', { cancelable: true })); await sleep(40);
  const otp = p.win.__calls.find(c => c[0] === 'otp');
  t('sign-in asks for a patient login, not a staff one', otp && otp[1].options.data.kind === 'patient' && !!p.doc.getElementById('cd'));
  p.doc.getElementById('rf').value = 'CMH261201-ABC123'; p.doc.getElementById('ph').value = '9820011111';
  p.doc.getElementById('pay').dispatchEvent(new p.win.Event('submit', { cancelable: true })); await sleep(40);
  t('guest finds booking and can pay', p.doc.getElementById('pay').textContent.includes('फ़ीस ऑनलाइन भरें') && clean(p));
  const q = page('patient.html', { ...full, profile: null }, 'en'); await sleep(60);
  t('first sign-in asks for details before anything else', !!q.doc.getElementById('pn') && q.doc.getElementById('pp').disabled === false && !q.doc.querySelector('.tabs'));
  t('no script errors (signed out / new)', p.errors.length + q.errors.length === 0, [...p.errors, ...q.errors].join(' | ').slice(0, 300));
}

console.log('public page');
for (const lang of ['en', 'hi', 'mr']) {
  const p = page('index.html', full, lang); await sleep(80);
  const body = p.doc.body.textContent;
  const want = { en: ['Find your doctor', 'Request an appointment online', 'Ask a question'], hi: ['अपना डॉक्टर खोजें', 'ऑनलाइन अपॉइंटमेंट का अनुरोध करें', 'सवाल पूछें'], mr: ['तुमचे डॉक्टर शोधा', 'ऑनलाइन अपॉइंटमेंटची विनंती करा', 'प्रश्न विचारा'] }[lang];
  t(`[${lang}] page text is in this language`, want.every(w => body.includes(w)), want.filter(w => !body.includes(w)).join(','));
  t(`[${lang}] html lang attribute set`, p.doc.documentElement.lang === lang);
  t(`[${lang}] doctor names, timings and phone numbers are untouched`, body.includes('Mon–Sat: 8–9 pm') && body.includes('80979 96418') && body.includes('Dr. B'));
  t(`[${lang}] speciality chips translated`, [...p.doc.querySelectorAll('#chips button')].some(b => b.textContent === (lang === 'en' ? 'Urology' : lang === 'hi' ? 'मूत्र रोग (यूरोलॉजी)' : 'मूत्ररोग (युरोलॉजी)')));
  t(`[${lang}] patient login link visible`, p.doc.getElementById('navPatient').hidden === false);
  if (lang !== 'en') {
    [...p.doc.querySelectorAll('.langsw button')].find(b => b.dataset.lang === 'en').click(); await sleep(30);
    const vis = () => { const c = p.doc.body.cloneNode(true); c.querySelectorAll('script,style,.langsw').forEach(x => x.remove()); return c.textContent; };
    const left = (vis().match(/[\u0900-\u097F][^\n]{0,30}/g) || []);
    t(`[${lang}] switching back to English restores every line`, vis().includes('Find your doctor') && vis().includes('WhatsApp us') && left.length === 0, left.slice(0, 3).join(' | '));
    [...p.doc.querySelectorAll('.langsw button')].find(b => b.dataset.lang === lang).click(); await sleep(30);
  }
  p.doc.querySelector('.cbot-btn').click();
  p.doc.querySelector('.cbot input').value = 'hello'; p.doc.querySelector('.cbot form').dispatchEvent(new p.win.Event('submit', { cancelable: true })); await sleep(40);
  t(`[${lang}] chat reply shown as text; urgent reply marked`, !!p.doc.querySelector('.cbot-msg.urgent') && clean(p) && p.doc.querySelector('.cbot').textContent.includes('108'));
  const f = p.doc.getElementById('bookForm').elements;
  f.name.value = 'Test P'; f.phone.value = '9820011111'; f.spec.value = 'ENT'; f.spec.dispatchEvent(new p.win.Event('change')); f.doctor.value = '1'; f.consent.checked = true;
  p.doc.getElementById('bookForm').dispatchEvent(new p.win.Event('submit', { cancelable: true })); await sleep(60);
  const sent = p.win.__calls.find(c => c[0] === 'book_appointment_v2');
  t(`[${lang}] booking sends the page language and shows the reference + pay link`, sent && sent[1].p_lang === lang && p.doc.getElementById('bookRes').textContent.includes('CMH261201-BBBBBB') && !!p.doc.querySelector('#bookRes a[href="patient.html#pay"]'), p.doc.getElementById('bookRes').textContent.slice(0, 120));
  t(`[${lang}] no script errors`, p.errors.length === 0, p.errors.join(' | ').slice(0, 300));
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
