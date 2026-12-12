import json, re
def rep(s, a, b):
    assert s.count(a) == 1, (s.count(a), a[:90])
    return s.replace(a, b)
def cut(s, start, end, new):
    i = s.index(start); j = s.index(end, i); return s[:i] + new + s[j:]

# Transcribed from the hospital's printed "List of Consultants" (photo received 27 Nov 2026)
DOCS = [
 ("Physician", "Dr. Hussain Ahmed Siddiqui", "MBBS, MD, DNB", "Mon–Sat: 3–5 pm; 8–10 pm by appointment"),
 ("Physician", "Dr. Nazia Bhatti", "MBBS, MD (Medicine)", "Mon–Sat: 6–7 pm"),
 ("General Surgery", "Dr. Rajeev Naik", "MBBS, MS (Gen. Surgery), FICS, FIAGES", "Mon–Sat: 9–10 pm"),
 ("General Surgery", "Dr. Sonam Devlekar", "MBBS, MS, DNB (Gen. Surgery), FIAGES, FMAS", "Mon–Sat: 4:30–5:30 pm"),
 ("General Surgery", "Dr. Suyog Shetye", "MBBS, MS (Gen. Surgery), FICS, FIAGES", "Mon, Tue & Thu: 7–8 pm"),
 ("General Surgery", "Dr. Swapnadeep S. Thale", "MBBS, MS (General Surgery); laparoscopic surgeon", "Mon–Sat: 4:30–6 pm; Tue: 1–2 pm"),
 ("Gynecology", "Dr. Disha Jain", "MBBS, MS (OBGY), DNB (OBGY); laparoscopy surgeon", "Mon–Sat: 3–5 pm"),
 ("Gynecology", "Dr. Vinit R. Dhadke", "MS (Obstetrics & Gynecology), FMAS; laparoscopy surgeon", "2–3 pm by appointment"),
 ("Dermatology", "Dr. Snehal Hadawale", "Skin, aesthetics & trichology", "Mon–Sat: 2–3 pm by appointment"),
 ("Orthopedic Surgery", "Dr. Swapnil Tambe", "Orthopedic surgeon", "Mon–Sat: 9:30–10:30 pm"),
 ("Orthopedic Surgery", "Dr. Amey Adate", "DNB (Ortho), MRCS (Edinburgh), FIJR, FISS", "Mon–Sat: 7–8 pm"),
 ("Chest Physician", "Dr. Neel S. Mehta", "MBBS, DNB (Chest), DTCD", "Mon–Sat: by appointment"),
 ("Chest Physician", "Dr. Tanvi Bhatt", "MBBS, MD, DNB (Chest)", "Mon–Sat: by appointment"),
 ("ENT", "Dr. Kishorilal D. Gyani", "", "Mon–Sat: 8–9 pm"),
 ("Pediatrics", "Dr. Prashant Jain", "MBBS, MD (Pediatrics)", "Mon–Sat: 6–7 pm"),
 ("Pediatric Surgery", "Dr. Mehta", "MBBS, DNB (Gen. Surgery), MCh (Paediatric Surgery), MNAMS", "Mon–Sat: 5:30–6:30 pm"),
 ("Cardiology", "Dr. Deepak Shejol", "MBBS, MD, DM, DNB", "Mon–Sat: by appointment"),
 ("Nephrology", "Dr. Amjad Pathan", "MD", "Mon–Sat: by appointment"),
 ("Nephrology", "Dr. Sandeep Bhurke", "MBBS, MD, DNB", "Mon–Sat: 6–7 pm by appointment"),
 ("Physiotherapy", "Dr. Meeta Sharma", "BPTh (Mumbai)", "Mon–Sat: 9–10 am"),
 ("Psychiatry", "Dr. Aslam Khan", "MBBS, DPM", "Mon–Sat: 12:30–1:30 pm"),
 ("Urology", "Dr. Rushab Daga", "", "Daily by appointment"),
 ("Gastroenterology", "Dr. Rishikesh N. Malokar", "MBBS, MD, DNB", "Mon–Sat: by appointment"),
 ("Gastroenterology", "Dr. Sachet Chandak", "MBBS, MD, DM", "Mon–Sat: by appointment"),
 ("Neuro & Spine Surgery", "Dr. Mazhar Khan Mulla", "MBBS, MS, MCh (Neurosurgery)", "Mon–Sat: by appointment"),
 ("Neuro & Spine Surgery", "Dr. Prakash Palave", "MBBS, MS, MCh (Neurosurgery)", "Mon–Sat: by appointment"),
 ("Oncology", "Dr. Deep Vora", "MBBS; medical oncologist & hemato-oncologist", "Mon–Sat: by appointment"),
]
NS, ND = len({d[0] for d in DOCS}), len(DOCS)
q = lambda x: "'" + x.replace("'", "''") + "'"

# ---------- database ----------
p = 'supabase/schema.sql'; s = open(p, encoding='utf-8').read()
s = rep(s, "  timing text not null default '',\n  fee numeric", "  timing text not null default '',\n  qualification text not null default '' check (char_length(qualification) <= 120),\n  fee numeric")
i = s.index("insert into public.doctors (speciality, name, timing, sort) values"); j = s.index(";", i) + 1
s = s[:i] + "insert into public.doctors (speciality, name, qualification, timing, sort) values\n" + ",\n".join(
    " (%s,%s,%s,%s,%d)" % (q(d[0]), q(d[1]), q(d[2]), q(d[3]), n + 1) for n, d in enumerate(DOCS)) + ";" + s[j:]
open(p, 'w', encoding='utf-8').write(s)
p = 'test/test.mjs'; t = open(p, encoding='utf-8').read()
t = rep(t, "r => r.rows[0].c === 24);", "r => r.rows[0].c === %d);" % ND)
open(p, 'w', encoding='utf-8').write(t)

# ---------- portal: degrees editable ----------
p = 'site/app.html'; s = open(p, encoding='utf-8').read()
s = rep(s, 'const timing = h("input", { type: "text", value: x.timing || "", maxlength: 80 }),', 'const timing = h("input", { type: "text", value: x.timing || "", maxlength: 80 }), degree = h("input", { type: "text", value: x.qualification || "", maxlength: 120, placeholder: "Degrees" }),')
s = rep(s, 'h("td", {}, h("b", {}, x.name), h("small", {}, x.speciality)), h("td", {}, timing), h("td", {}, fee),', 'h("td", {}, h("b", {}, x.name), h("small", {}, x.speciality)), h("td", {}, timing, degree), h("td", {}, fee),')
s = rep(s, 'update({ timing: timing.value.trim(), fee:', 'update({ timing: timing.value.trim(), qualification: degree.value.trim(), fee:')
s = rep(s, '["Doctor", "Timing shown on website", "Fee (₹)",', '["Doctor", "Timing and degrees shown on website", "Fee (₹)",')
open(p, 'w', encoding='utf-8').write(s)

# ---------- public website ----------
p = 'site/index.html'; s = open(p, encoding='utf-8').read()
s = rep(s, "16 specialities, 24 consultants, open 24 hours.", "%d specialities, %d consultants, open 24 hours." % (NS, ND))
s = rep(s, '<div class="stat"><b>16</b><span>Specialities</span></div>', '<div class="stat"><b id="nSpec">%d</b><span>Specialities</span></div>' % NS)
s = rep(s, '<div class="stat"><b>24</b><span>Consultants</span></div>', '<div class="stat"><b id="nDoc">%d</b><span>Consultants</span></div>' % ND)
s = rep(s, '<span class="mark" aria-hidden="true"></span>', '<img class="logo" src="img/logo.png" width="40" height="52" alt="">')
s = rep(s, "  .brand strong{", "  .logo{flex:none;border-radius:6px;background:#fff}\n  .doc .deg{font-size:13.5px;color:var(--muted)}\n  .fac{display:grid;grid-template-columns:1.1fr 1fr;gap:28px;align-items:center}\n  .fac img{width:100%;height:auto;border-radius:16px;border:1px solid var(--line)}\n  .fac ul{margin:0;padding:0;list-style:none;display:grid;gap:10px}\n  .fac li{background:#fff;border:1px solid var(--line);border-radius:12px;padding:12px 16px}\n  .fac li b{color:var(--navy)}\n  .btn-wa{background:#1fa855;color:#fff}.btn-wa:hover{background:#178a45}\n  @media(max-width:820px){.fac{grid-template-columns:1fr}}\n  .brand strong{")

# doctor data + rendering (database first, this list as the fallback)
new_js = "const DOCTORS = " + json.dumps([list(d) for d in DOCS], ensure_ascii=False, indent=1).replace("\n  ", " ").replace("\n ]", "]") + ''';
const chips = document.getElementById("chips");
const grid = document.getElementById("grid");
let active = "All";

function el(tag, cls, text){
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
}
function render(){
  const specs = ["All", ...new Set(DOCTORS.map(d => d[0]))];
  if (!specs.includes(active)) active = "All";
  document.getElementById("nSpec").textContent = specs.length - 1;
  document.getElementById("nDoc").textContent = DOCTORS.length;
  chips.replaceChildren(...specs.map(s => {
    const b = el("button", "chip", s);
    b.type = "button";
    b.setAttribute("aria-pressed", String(s === active));
    b.addEventListener("click", () => { active = s; render(); });
    return b;
  }));
  grid.replaceChildren(...DOCTORS.filter(d => active === "All" || d[0] === active).map(d => {
    const c = el("article", "doc");
    c.append(el("span", "spec", d[0]), el("h3", "", d[1]));
    if (d[2]) c.append(el("span", "deg", d[2]));
    c.append(el("span", "time", d[3]));
    const a = el("a", "", "Call to book");
    a.href = "tel:+918097996418";
    c.append(a);
    return c;
  }));
}
render();
'''
s = cut(s, "const DOCTORS = [", "\n/* ---------- online appointment request ---------- */", new_js)
# when the database is connected, the list on the page comes from it (so changes in the portal show here)
s = rep(s, 'sb.from("doctors").select("id,name,speciality,timing").order("sort").then(({ data, error }) => {\n    if (error || !data || !data.length) return;',
        'sb.from("doctors").select("id,name,speciality,timing,qualification").order("sort").then(({ data, error }) => {\n    if (error || !data || !data.length) return;\n    DOCTORS.length = 0; data.forEach(d => DOCTORS.push([d.speciality, d.name, d.qualification || "", d.timing])); render();')

# WhatsApp buttons
WA = "https://wa.me/918097996418?text=" + "Hello%2C%20I%20want%20to%20book%20an%20appointment%20at%20Care%20Multispeciality%20Hospital."
s = rep(s, '    <a class="btn btn-ghost" href="#doctors">See doctors &amp; OPD timings</a>', '    <a class="btn btn-wa" href="%s" target="_blank" rel="noopener">WhatsApp us</a>\n    <a class="btn btn-ghost" href="#doctors">See doctors &amp; OPD timings</a>' % WA)
s = rep(s, '      <a class="btn btn-ghost" href="mailto:carehospital007@gmail.com">Email us</a>', '      <a class="btn btn-wa" href="%s" target="_blank" rel="noopener">WhatsApp 80979 96418</a>\n      <a class="btn btn-ghost" href="mailto:carehospital007@gmail.com">Email us</a>' % WA)
s = rep(s, '  <a class="btn btn-primary" href="tel:+918097996418">Call now</a>\n', '  <a class="btn btn-primary" href="tel:+918097996418">Call now</a>\n  <a class="btn btn-wa" href="%s" target="_blank" rel="noopener">WhatsApp</a>\n' % WA)

# facilities (only what the hospital's own photos show)
s = rep(s, '<section id="book" hidden>', '''<section id="facilities" class="alt"><div class="wrap">
  <h2>Inside the hospital</h2>
  <p class="lead">Consultation, tests, surgery and admission in one building.</p>
  <div class="fac">
    <img src="img/opd-room.jpg" width="960" height="1280" alt="OPD consulting room on the ground floor with an examination couch and the doctor's desk" loading="lazy" style="max-height:520px;object-fit:cover">
    <ul>
      <li><b>OPD consulting rooms</b> on the ground floor, with a waiting area</li>
      <li><b>Operation theatre</b> for planned surgeries</li>
      <li><b>General ward</b> for patients who need to be admitted</li>
      <li><b>Deluxe room</b> for more privacy during your stay</li>
      <li><b>Laboratory</b> for tests inside the hospital</li>
      <li><b>First-floor waiting area</b> for relatives of admitted patients</li>
    </ul>
  </div>
</div></section>

<section id="book" hidden>''')
s = rep(s, '<section id="why" class="alt">', '<section id="why">')
s = rep(s, '    <a href="#why">Why Care</a>', '    <a href="#facilities">Facilities</a>\n    <a href="#why">Why Care</a>')
s = rep(s, "Consultant timings may change; please confirm by phone.</div></footer>", 'Consultant timings may change; please confirm by phone. <a href="privacy.html" style="color:#c9dbe5">Privacy</a></div></footer>')
ld = {"@context": "https://schema.org", "@type": "Hospital", "name": "Care Multispeciality Hospital", "telephone": "+918097996418", "email": "carehospital007@gmail.com",
      "address": {"@type": "PostalAddress", "streetAddress": "Ground Floor, New Taj Building, near Chirag Nagar Police Station, Opp. Naval Park", "addressLocality": "Ghatkopar (West), Mumbai", "addressRegion": "Maharashtra", "postalCode": "400086", "addressCountry": "IN"},
      "geo": {"@type": "GeoCoordinates", "latitude": 19.087237, "longitude": 72.8990193}, "openingHours": "Mo-Su 00:00-23:59",
      "medicalSpecialty": sorted({d[0] for d in DOCS})}
s = rep(s, "</head>", '<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False) + "</script>\n</head>")
open(p, 'w', encoding='utf-8').write(s)
print(NS, ND)
