/* Plain-language notes on what each specialist sees: name -> [icon key, description, common reasons to visit].
   No equipment or procedure is claimed here; the hospital should read these once. */
export const SPEC_INFO = {
  "Physician": ["stetho", "For fever, infections, diabetes, blood pressure, thyroid and other everyday or long-term illness. The right first stop when you are not sure which specialist you need.", ["Fever", "Diabetes", "Blood pressure", "Thyroid"]],
  "General Surgery": ["cross", "Consultation and surgery for hernia, appendix, gall bladder stones, piles and lumps, including laparoscopic (keyhole) surgery.", ["Hernia", "Appendix", "Gall stones", "Piles"]],
  "Gynecology": ["female", "Care for women at every stage: pregnancy check-ups, period problems, PCOS and gynecological surgery.", ["Pregnancy care", "Period problems", "PCOS", "Fibroids"]],
  "Dermatology": ["drop", "Treatment for skin, hair and nail problems such as acne, hair fall, allergies and infections.", ["Acne", "Hair fall", "Skin allergy", "Fungal infection"]],
  "Orthopedic Surgery": ["bone", "Bone, joint and muscle problems: fractures, knee and back pain, arthritis and sports injuries.", ["Fracture", "Knee pain", "Back pain", "Arthritis"]],
  "Chest Physician": ["lungs", "Breathing and lung problems such as asthma, a cough that does not go away, TB and breathlessness.", ["Asthma", "Long cough", "Breathlessness", "TB"]],
  "ENT": ["ear", "Ear, nose and throat: ear pain or discharge, sinus trouble, tonsils, hearing and voice problems.", ["Ear pain", "Sinus", "Tonsils", "Hearing loss"]],
  "Pediatrics": ["baby", "A doctor for babies, children and teenagers: fever, cough and cold, growth, nutrition and newborn care.", ["Fever", "Cough & cold", "Growth & nutrition", "Newborn care"]],
  "Pediatric Surgery": ["baby", "Surgical problems in newborns and children, such as hernia, swellings and conditions present from birth that need an operation.", ["Hernia in children", "Birth conditions", "Urinary problems", "Lumps & swellings"]],
  "Cardiology": ["heart", "Heart care: chest pain, high blood pressure, palpitations, breathlessness and follow-up after a heart problem.", ["Chest pain", "High BP", "Palpitations", "Breathlessness"]],
  "Nephrology": ["kidney", "Kidney specialist: reduced kidney function, swelling of the feet or face, and kidney care for people with diabetes or blood pressure.", ["Kidney function", "Swelling", "High creatinine", "Diabetes & kidneys"]],
  "Physiotherapy": ["move", "Exercise-based treatment to reduce pain and regain movement after an injury, surgery, stroke or long-standing joint pain.", ["Back & neck pain", "After surgery", "Sports injury", "Stiff joints"]],
  "Psychiatry": ["brain", "Confidential help for anxiety, low mood, sleep problems, stress and addiction.", ["Anxiety", "Low mood", "Sleep problems", "Addiction"]],
  "Urology": ["kidney", "Urinary problems in men and women: kidney stones, prostate enlargement and urine infections.", ["Kidney stones", "Prostate", "Urine infection", "Burning urination"]],
  "Gastroenterology": ["stomach", "Stomach, liver and digestion: acidity, stomach pain that keeps coming back, jaundice and constipation.", ["Acidity", "Stomach pain", "Jaundice", "Constipation"]],
  "Neuro & Spine Surgery": ["brain", "Brain, spine and nerve problems: slipped disc, sciatica, long-standing back or neck pain and numbness.", ["Slipped disc", "Sciatica", "Neck pain", "Numbness"]],
  "Oncology": ["ribbon", "Cancer specialist: assessment of lumps and reports, treatment planning and care for blood disorders.", ["Cancer consultation", "Second opinion", "Blood disorders", "Treatment planning"]],
};
export const SPEC_ICON = {
  stetho: '<path d="M6 3v6a4 4 0 0 0 8 0V3"/><path d="M10 13v3a4 4 0 0 0 8 0v-1"/><circle cx="18" cy="13" r="2"/>',
  cross: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>',
  female: '<circle cx="12" cy="9" r="5"/><path d="M12 14v7M9 18h6"/>',
  drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/><path d="M9.500 14.500a2.500 2.500 0 0 0 2.500 2.500"/>',
  bone: '<path d="M8.600 5.400a2.300 2.300 0 1 0-3.200 3.200 2.300 2.300 0 0 0 2.300 .600l7.100 7.100a2.300 2.300 0 0 0 .600 2.300 2.300 2.300 0 1 0 3.200-3.200 2.300 2.300 0 0 0-2.300-.600L9.200 7.700a2.300 2.300 0 0 0-.600-2.300z"/>',
  lungs: '<path d="M12 4v8"/><path d="M12 12c-1.500 0-3 1-3 3M12 12c1.500 0 3 1 3 3"/><path d="M9 8c-3 1-5 5-5 9 0 2 1 3 2.500 3S9 18.500 9 16V8z"/><path d="M15 8c3 1 5 5 5 9 0 2-1 3-2.500 3S15 18.500 15 16V8z"/>',
  ear: '<path d="M7 10a5 5 0 0 1 10 0c0 3-3 4-3 7a3 3 0 0 1-6 0"/><path d="M10 10a2 2 0 0 1 4 0c0 1.500-2 2-2 3.500"/>',
  baby: '<circle cx="12" cy="12" r="8"/><path d="M9 14.500c1 1.500 5 1.500 6 0"/><path d="M9.500 10.500h.01M14.500 10.500h.01"/><path d="M12 4c0 1.500 1 2.200 2.200 2"/>',
  heart: '<path d="M12 20s-7-4.400-7-10a4 4 0 0 1 7-2.600A4 4 0 0 1 19 10c0 5.600-7 10-7 10z"/><path d="M7.500 12h2l1.200-2 1.800 4 1.200-2h2.800"/>',
  kidney: '<path d="M9 4c-3 0-5 3-5 7s2 8 5 8c2 0 3-1.500 3-3 0-2-1.500-2.500-1.500-5S12 8.500 12 7c0-1.500-1-3-3-3z"/><path d="M12 12h3a3 3 0 0 1 3 3v5"/>',
  move: '<circle cx="12" cy="5" r="2"/><path d="M5 10l7-1 7 1"/><path d="M12 9v6"/><path d="M12 15l-4 6M12 15l4 6"/>',
  brain: '<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 0V7a3 3 0 0 0-3-3z"/><path d="M15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 0"/>',
  stomach: '<path d="M9 3v4c0 2 1.500 2.500 3.500 2.500 3 0 6.500 1.500 6.500 5.500s-3 6-7 6c-3.500 0-6-2-6-5.500 0-2 1-3 3-3"/>',
  ribbon: '<path d="M12 3c-2.500 0-4 1.800-4 3.800C8 10 16 16 16 21"/><path d="M12 3c2.500 0 4 1.800 4 3.800C16 10 8 16 8 21"/>',
};

export const DOC_ILL = ["short", "tied"].map(hair =>
  '<svg class="doc-ill" viewBox="0 0 300 330" role="presentation">' +
  (hair === "tied" ? '<path d="M98 150c-10-46 14-82 52-82s62 36 52 82c-2 26-10 52-22 66h-60c-12-14-20-40-22-66z" fill="#2a2d38"/>' : '') +
  '<path d="M34 330c0-66 46-104 116-104s116 38 116 104z" fill="#fff"/>' +
  '<path d="M112 228l38 58 38-58c-12-5-64-5-76 0z" fill="#2563eb"/>' +
  '<path d="M112 228l22 92M188 228l-22 92" stroke="#d3e0e7" stroke-width="3" fill="none" stroke-linecap="round"/>' +
  '<path d="M132 184h36v38c0 12-8 20-18 20s-18-8-18-20z" fill="#e3ae8c"/>' +
  '<path d="M132 204c10 10 26 10 36 0v-10h-36z" fill="#cf9877"/>' +
  '<circle cx="105" cy="148" r="9" fill="#e9b997"/><circle cx="195" cy="148" r="9" fill="#e9b997"/>' +
  '<ellipse cx="150" cy="142" rx="45" ry="52" fill="#f1c6a5"/>' +
  (hair === "tied"
    ? '<path d="M104 140c-4-40 18-64 46-64s50 24 46 64c-8-22-24-36-48-38-20 4-36 16-44 38z" fill="#2a2d38"/>'
    : '<path d="M105 138c-6-44 18-66 46-66 30 0 52 22 44 66-4-20-14-32-28-36-18 4-40 4-48 0-8 8-12 20-14 36z" fill="#2a2d38"/>') +
  '<circle cx="133" cy="146" r="3.600" fill="#2a2d38"/><circle cx="167" cy="146" r="3.600" fill="#2a2d38"/>' +
  '<path d="M136 166q14 11 28 0" stroke="#b56f5a" stroke-width="3.200" fill="none" stroke-linecap="round"/>' +
  '<path d="M120 230c-6 40 8 66 30 68 22-2 36-28 30-68" stroke="#22384a" stroke-width="5" fill="none" stroke-linecap="round"/>' +
  '<circle cx="150" cy="303" r="10" fill="#c7d5dd" stroke="#22384a" stroke-width="4"/>' +
  '<rect x="196" y="270" width="34" height="5" rx="2.500" fill="#d3e0e7"/><rect x="204" y="258" width="5" height="16" rx="2" fill="#2563eb"/>' +
  '</svg>');
