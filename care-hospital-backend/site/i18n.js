/* Language switch for the public pages: English, Hindi, Marathi.
   The page stays written in English; this file swaps visible text using the table below.
   Doctor names, degrees, timings, phone numbers and addresses on signboards are left as they are.
   Hindi and Marathi wording should be read once by the hospital before going live. */
(function () {
  "use strict";
  // English text -> [Hindi, Marathi]
  var T = {
    "Open 24 hours": ["24 घंटे खुला", "24 तास सुरू"],
    "· 24×7 emergency service": ["· 24×7 इमरजेंसी सेवा", "· 24×7 इमर्जन्सी सेवा"],
    "Chirag Nagar, Ghatkopar (West), Mumbai 400086": ["चिराग नगर, घाटकोपर (पश्चिम), मुंबई 400086", "चिराग नगर, घाटकोपर (पश्चिम), मुंबई 400086"],
    "Ghatkopar (West), Mumbai": ["घाटकोपर (पश्चिम), मुंबई", "घाटकोपर (पश्चिम), मुंबई"],
    "Doctors & timings": ["डॉक्टर और समय", "डॉक्टर आणि वेळा"],
    "Book online": ["ऑनलाइन बुक करें", "ऑनलाइन बुक करा"],
    "Facilities": ["सुविधाएँ", "सुविधा"],
    "Why Care": ["केयर क्यों", "केअर का"],
    "Contact": ["संपर्क", "संपर्क"],
    "Patient login": ["मरीज़ लॉगिन", "रुग्ण लॉगिन"],
    "Call 80979 96418": ["कॉल करें 80979 96418", "कॉल करा 80979 96418"],
    "Open 24 hours · emergency service": ["24 घंटे खुला · इमरजेंसी सेवा", "24 तास सुरू · इमर्जन्सी सेवा"],
    "Specialist doctors for your whole family, close to home in Ghatkopar.": ["आपके पूरे परिवार के लिए विशेषज्ञ डॉक्टर, घाटकोपर में घर के पास।", "तुमच्या संपूर्ण कुटुंबासाठी तज्ज्ञ डॉक्टर, घाटकोपरमध्ये घराजवळ."],
    "From a child's fever to heart, kidney and bone care, see the right specialist under one roof. Call us and we will book your consultation.": ["बच्चे के बुखार से लेकर दिल, किडनी और हड्डी के इलाज तक, सही विशेषज्ञ एक ही छत के नीचे। हमें कॉल करें, हम आपकी अपॉइंटमेंट बुक कर देंगे।", "मुलाच्या तापापासून हृदय, मूत्रपिंड आणि हाडांच्या उपचारांपर्यंत, योग्य तज्ज्ञ एकाच छताखाली. आम्हाला कॉल करा, आम्ही तुमची अपॉइंटमेंट बुक करू."],
    "Call to book: 80979 96418": ["बुक करने के लिए कॉल करें: 80979 96418", "बुक करण्यासाठी कॉल करा: 80979 96418"],
    "WhatsApp us": ["WhatsApp करें", "WhatsApp करा"],
    "See doctors & OPD timings": ["डॉक्टर और OPD का समय देखें", "डॉक्टर आणि OPD च्या वेळा पहा"],
    "Specialities": ["विशेषज्ञताएँ", "विशेष विभाग"],
    "Consultants": ["डॉक्टर", "डॉक्टर"],
    "24 hrs": ["24 घंटे", "24 तास"],
    "Open every day": ["हर दिन खुला", "दररोज सुरू"],
    "Mon–Sat": ["सोम–शनि", "सोम–शनि"],
    "Daily OPD": ["रोज़ OPD", "दररोज OPD"],
    "Find your doctor": ["अपना डॉक्टर खोजें", "तुमचे डॉक्टर शोधा"],
    "Find doctor": ["डॉक्टर खोजें", "डॉक्टर शोधा"],
    "Book appointment": ["अपॉइंटमेंट बुक करें", "अपॉइंटमेंट बुक करा"],
    "Common reasons to visit": ["किन तकलीफ़ों में दिखाएँ", "कोणत्या त्रासांसाठी दाखवावे"],
    "View all doctors": ["सभी डॉक्टर देखें", "सर्व डॉक्टर पहा"],
    "Choose a speciality to see the consultants and their OPD timings.": ["डॉक्टर और उनका OPD समय देखने के लिए विशेषज्ञता चुनें।", "डॉक्टर आणि त्यांच्या OPD च्या वेळा पाहण्यासाठी विभाग निवडा."],
    "Please call and confirm the consultant's availability and timing before you visit.": ["आने से पहले कृपया कॉल करके डॉक्टर की उपलब्धता और समय पक्का कर लें।", "येण्यापूर्वी कृपया कॉल करून डॉक्टरांची उपलब्धता आणि वेळ निश्चित करा."],
    "Inside the hospital": ["अस्पताल के अंदर", "हॉस्पिटलच्या आत"],
    "Consultation, tests, medicines, surgery and admission in one building.": ["परामर्श, जाँच, दवाइयाँ, सर्जरी और भर्ती, सब एक ही इमारत में।", "तपासणी, चाचण्या, औषधे, शस्त्रक्रिया आणि दाखल, सर्व एकाच इमारतीत."],
    "Reception": ["रिसेप्शन", "रिसेप्शन"],
    "OPD consulting room": ["OPD परामर्श कक्ष", "OPD तपासणी कक्ष"],
    "Operation theatre": ["ऑपरेशन थिएटर", "ऑपरेशन थिएटर"],
    "General ward": ["जनरल वार्ड", "जनरल वॉर्ड"],
    "Deluxe room": ["डीलक्स रूम", "डिलक्स रूम"],
    "Laboratory": ["लैबोरेटरी", "लॅबोरेटरी"],
    "24×7 emergency service": ["24×7 इमरजेंसी सेवा", "24×7 इमर्जन्सी सेवा"],
    "OPD consulting rooms": ["OPD परामर्श कक्ष", "OPD तपासणी कक्ष"],
    "on the ground floor": ["ग्राउंड फ्लोर पर", "तळमजल्यावर"],
    "for surgeries": ["सर्जरी के लिए", "शस्त्रक्रियांसाठी"],
    "General ward and deluxe room": ["जनरल वार्ड और डीलक्स रूम", "जनरल वॉर्ड आणि डिलक्स रूम"],
    "for admission": ["भर्ती के लिए", "दाखल होण्यासाठी"],
    "for tests inside the hospital": ["अस्पताल के अंदर जाँच के लिए", "हॉस्पिटलमध्येच चाचण्यांसाठी"],
    "Sonography": ["सोनोग्राफी", "सोनोग्राफी"],
    "available in the hospital": ["अस्पताल में उपलब्ध", "हॉस्पिटलमध्ये उपलब्ध"],
    "Pharmacy": ["फार्मेसी", "फार्मसी"],
    "inside the hospital": ["अस्पताल के अंदर", "हॉस्पिटलच्या आत"],
    "Waiting areas": ["प्रतीक्षा कक्ष", "प्रतीक्षा कक्ष"],
    "on the ground and first floor": ["ग्राउंड और पहली मंज़िल पर", "तळमजल्यावर आणि पहिल्या मजल्यावर"],
    "How it works": ["यह कैसे काम करता है", "हे कसे काम करते"],
    "Fill the form": ["फॉर्म भरें", "फॉर्म भरा"],
    "Choose the speciality, doctor and a date that suits you.": ["स्पेशलिटी, डॉक्टर और अपनी सुविधा की तारीख चुनें।", "स्पेशालिटी, डॉक्टर आणि तुमच्या सोयीची तारीख निवडा."],
    "We call you": ["हम आपको कॉल करेंगे", "आम्ही तुम्हाला कॉल करू"],
    "Our front desk calls to confirm the time.": ["हमारा फ्रंट डेस्क समय पक्का करने के लिए कॉल करेगा।", "आमचा फ्रंट डेस्क वेळ निश्चित करण्यासाठी कॉल करेल."],
    "Visit the hospital": ["अस्पताल आएं", "हॉस्पिटलला या"],
    "Come at the confirmed time and meet your doctor.": ["तय समय पर आएं और अपने डॉक्टर से मिलें।", "ठरलेल्या वेळी या आणि तुमच्या डॉक्टरांना भेटा."],
    "Prefer to talk?": ["बात करना चाहते हैं?", "बोलायचे आहे का?"],
    "Emergency? Do not wait for a call back. Call now, we are open 24 hours.": ["इमरजेंसी है? कॉल बैक का इंतज़ार न करें। अभी कॉल करें, हम 24 घंटे खुले हैं।", "इमर्जन्सी आहे? कॉल बॅकची वाट पाहू नका. आत्ताच कॉल करा, आम्ही 24 तास सुरू आहोत."],
    "Tap what is troubling you": ["जो तकलीफ़ है उस पर टैप करें", "जो त्रास आहे त्यावर टॅप करा"],
    "Usually seen by": ["आम तौर पर ये देखते हैं", "सहसा हे पाहतात"],
    "Our front desk will confirm the right doctor when they call.": ["कॉल पर हमारा फ्रंट डेस्क सही डॉक्टर की पुष्टि करेगा।", "कॉलवर आमचा फ्रंट डेस्क योग्य डॉक्टर निश्चित करेल."],
    "Request an appointment online": ["ऑनलाइन अपॉइंटमेंट का अनुरोध करें", "ऑनलाइन अपॉइंटमेंटची विनंती करा"],
    "Fill this short form. Our front desk will call you to confirm the time.": ["यह छोटा फॉर्म भरें। हमारा फ्रंट डेस्क समय पक्का करने के लिए आपको कॉल करेगा।", "हा छोटा फॉर्म भरा. वेळ निश्चित करण्यासाठी आमचा फ्रंट डेस्क तुम्हाला कॉल करेल."],
    "Patient name": ["मरीज़ का नाम", "रुग्णाचे नाव"],
    "Mobile number": ["मोबाइल नंबर", "मोबाइल नंबर"],
    "Age": ["उम्र", "वय"],
    "Gender": ["लिंग", "लिंग"],
    "Prefer not to say": ["बताना नहीं चाहते", "सांगू इच्छित नाही"],
    "Male": ["पुरुष", "पुरुष"],
    "Female": ["महिला", "स्त्री"],
    "Other": ["अन्य", "इतर"],
    "Speciality": ["विशेषज्ञता", "विभाग"],
    "Doctor": ["डॉक्टर", "डॉक्टर"],
    "Preferred date": ["पसंदीदा तारीख", "पसंतीची तारीख"],
    "Time": ["समय", "वेळ"],
    "What is the problem? (optional)": ["क्या तकलीफ़ है? (वैकल्पिक)", "काय त्रास आहे? (ऐच्छिक)"],
    "How did you hear about us?": ["आपको हमारे बारे में कैसे पता चला?", "तुम्हाला आमच्याबद्दल कसे कळले?"],
    "Choose": ["चुनें", "निवडा"],
    "Doctor or friend": ["डॉक्टर या दोस्त", "डॉक्टर किंवा मित्र"],
    "Health camp": ["हेल्थ कैंप", "आरोग्य शिबिर"],
    "Saw the hospital": ["अस्पताल देखा", "हॉस्पिटल पाहिले"],
    "The hospital may call or WhatsApp me about this appointment.": ["अस्पताल इस अपॉइंटमेंट के बारे में मुझे कॉल या WhatsApp कर सकता है।", "या अपॉइंटमेंटबद्दल हॉस्पिटल मला कॉल किंवा WhatsApp करू शकते."],
    "Request appointment": ["अपॉइंटमेंट का अनुरोध भेजें", "अपॉइंटमेंटची विनंती पाठवा"],
    "Not sure which doctor? We will call you": ["पता नहीं कौन-सा डॉक्टर? हम आपको कॉल करेंगे", "कोणते डॉक्टर ते माहीत नाही? आम्ही तुम्हाला कॉल करू"],
    "Leave your number and tell us the problem. Our front desk will call and guide you.": ["अपना नंबर छोड़ें और तकलीफ़ बताएँ। हमारा फ्रंट डेस्क कॉल करके आपको सही डॉक्टर बताएगा।", "तुमचा नंबर द्या आणि त्रास सांगा. आमचा फ्रंट डेस्क कॉल करून मार्गदर्शन करेल."],
    "Your name": ["आपका नाम", "तुमचे नाव"],
    "Yes, the hospital may call or WhatsApp me on this number.": ["हाँ, अस्पताल मुझे इस नंबर पर कॉल या WhatsApp कर सकता है।", "हो, हॉस्पिटल मला या नंबरवर कॉल किंवा WhatsApp करू शकते."],
    "Call me back": ["मुझे कॉल करें", "मला कॉल करा"],
    "Why families choose Care": ["परिवार केयर को क्यों चुनते हैं", "कुटुंबे केअर का निवडतात"],
    "One hospital in your neighbourhood for everyday illness and specialist treatment.": ["रोज़मर्रा की बीमारी और विशेषज्ञ इलाज के लिए आपके मोहल्ले का एक अस्पताल।", "रोजच्या आजारांसाठी आणि तज्ज्ञ उपचारांसाठी तुमच्या परिसरातील एक हॉस्पिटल."],
    "Many specialists, one address": ["कई विशेषज्ञ, एक पता", "अनेक तज्ज्ञ, एक पत्ता"],
    "Physician, surgery, gynecology, pediatrics, orthopedics, cardiology, nephrology, urology and more, without travelling across the city.": ["फिजिशियन, सर्जरी, स्त्री रोग, बाल रोग, हड्डी रोग, हृदय रोग, किडनी रोग, मूत्र रोग और भी बहुत कुछ, शहर भर में भटके बिना।", "फिजिशियन, शस्त्रक्रिया, स्त्रीरोग, बालरोग, अस्थिरोग, हृदयरोग, मूत्रपिंड विकार, मूत्ररोग आणि बरेच काही, शहरभर न फिरता."],
    "The hospital is open day and night, all seven days. Evening OPD slots suit people who work during the day.": ["अस्पताल सातों दिन, दिन-रात खुला है। शाम की OPD उन लोगों के लिए ठीक है जो दिन में काम करते हैं।", "हॉस्पिटल आठवड्याचे सातही दिवस, दिवस-रात्र सुरू असते. दिवसा काम करणाऱ्यांसाठी संध्याकाळची OPD सोयीची आहे."],
    "Easy to reach": ["पहुँचना आसान", "पोहोचणे सोपे"],
    "On the ground floor, near Chirag Nagar Police Station and opposite Naval Park, just off LBS Marg.": ["ग्राउंड फ्लोर पर, चिराग नगर पुलिस स्टेशन के पास और नेवल पार्क के सामने, LBS मार्ग के ठीक पास।", "तळमजल्यावर, चिराग नगर पोलीस स्टेशनजवळ आणि नेव्हल पार्कसमोर, LBS मार्गालगत."],
    "Book an appointment": ["अपॉइंटमेंट बुक करें", "अपॉइंटमेंट बुक करा"],
    "Call either number. Tell us the problem and we will guide you to the right doctor.": ["किसी भी नंबर पर कॉल करें। तकलीफ़ बताएँ, हम आपको सही डॉक्टर तक पहुँचाएँगे।", "कोणत्याही नंबरवर कॉल करा. त्रास सांगा, आम्ही तुम्हाला योग्य डॉक्टरांकडे पाठवू."],
    "Get directions": ["रास्ता देखें", "मार्ग पहा"],
    "Email us": ["ईमेल करें", "ईमेल करा"],
    "Address": ["पता", "पत्ता"],
    "Hours": ["समय", "वेळ"],
    "Open 24 hours, all days. OPD Monday to Saturday.": ["हर दिन 24 घंटे खुला। OPD सोमवार से शनिवार।", "दररोज 24 तास सुरू. OPD सोमवार ते शनिवार."],
    "Email": ["ईमेल", "ईमेल"],
    "© Care Multispeciality Hospital, Ghatkopar (West), Mumbai. Consultant timings may change; please confirm by phone.": ["© केयर मल्टीस्पेशलिटी हॉस्पिटल, घाटकोपर (पश्चिम), मुंबई। डॉक्टरों का समय बदल सकता है; कृपया फोन पर पक्का कर लें।", "© केअर मल्टीस्पेशालिटी हॉस्पिटल, घाटकोपर (पश्चिम), मुंबई. डॉक्टरांच्या वेळा बदलू शकतात; कृपया फोनवर खात्री करा."],
    "Privacy": ["गोपनीयता", "गोपनीयता"],
    "Call now": ["अभी कॉल करें", "आत्ता कॉल करा"],
    "Directions": ["रास्ता", "मार्ग"],
    "10 digit number": ["10 अंकों का नंबर", "10 अंकी नंबर"],
    "All": ["सभी", "सर्व"],
    "Call to book": ["बुक करने के लिए कॉल करें", "बुक करण्यासाठी कॉल करा"],
    "Choose speciality": ["विशेषज्ञता चुनें", "विभाग निवडा"],
    "Choose doctor": ["डॉक्टर चुनें", "डॉक्टर निवडा"],
    "Choose time": ["समय चुनें", "वेळ निवडा"],
    "No free time on this day": ["इस दिन कोई समय खाली नहीं है", "या दिवशी वेळ उपलब्ध नाही"],
    "Sending your request…": ["आपका अनुरोध भेजा जा रहा है…", "तुमची विनंती पाठवत आहोत…"],
    "Thank you. We will call you soon.": ["धन्यवाद। हम जल्द ही आपको कॉल करेंगे।", "धन्यवाद. आम्ही लवकरच तुम्हाला कॉल करू."],
    "Pay the fee online": ["फ़ीस ऑनलाइन भरें", "फी ऑनलाइन भरा"],
    // specialities
    "Physician": ["फिजिशियन (सामान्य चिकित्सा)", "फिजिशियन (सामान्य औषधोपचार)"],
    "General Surgery": ["जनरल सर्जरी", "जनरल सर्जरी"],
    "Gynecology": ["स्त्री रोग", "स्त्रीरोग"],
    "Dermatology": ["त्वचा रोग", "त्वचारोग"],
    "Orthopedic Surgery": ["हड्डी रोग सर्जरी", "अस्थिरोग शस्त्रक्रिया"],
    "Chest Physician": ["छाती रोग विशेषज्ञ", "छातीरोग तज्ज्ञ"],
    "ENT": ["कान-नाक-गला (ENT)", "कान-नाक-घसा (ENT)"],
    "Pediatrics": ["बाल रोग", "बालरोग"],
    "Pediatric Surgery": ["बाल शल्य चिकित्सा", "बाल शस्त्रक्रिया"],
    "Cardiology": ["हृदय रोग", "हृदयरोग"],
    "Nephrology": ["किडनी रोग (नेफ्रोलॉजी)", "मूत्रपिंड विकार (नेफ्रोलॉजी)"],
    "Physiotherapy": ["फिजियोथेरेपी", "फिजिओथेरपी"],
    "Psychiatry": ["मनोचिकित्सा", "मानसोपचार"],
    "Urology": ["मूत्र रोग (यूरोलॉजी)", "मूत्ररोग (युरोलॉजी)"],
    "Gastroenterology": ["पेट व लिवर रोग (गैस्ट्रोएंटरोलॉजी)", "पोट व यकृत विकार (गॅस्ट्रोएन्टेरोलॉजी)"],
    "Neuro & Spine Surgery": ["न्यूरो व स्पाइन सर्जरी", "मेंदू व मणका शस्त्रक्रिया"],
    "Oncology": ["कैंसर रोग (ऑन्कोलॉजी)", "कर्करोग (ऑन्कोलॉजी)"]
  };
  var IDX = { hi: 0, mr: 1 };
  var lang = "en";
  try { var saved = localStorage.getItem("care_lang"); if (saved === "hi" || saved === "mr") lang = saved; } catch (e) {}

  var orig = new WeakMap();           // text node -> its English text
  var origAttr = new WeakMap();       // element -> English placeholder
  var mine = new WeakMap();           // text node -> the text this file last wrote into it
  var norm = function (s) { return s.replace(/\s+/g, " ").trim(); };

  function tr(s) {                    // used by other scripts for text they build themselves
    var row = T[norm(s)];
    return lang !== "en" && row ? row[IDX[lang]] : s;
  }
  function doNode(n) {
    var p = n.parentElement;
    if (!p || p.closest("script,style,[data-no-i18n]")) return;
    if (!orig.has(n)) { if (!/[A-Za-z]/.test(n.nodeValue)) return; orig.set(n, n.nodeValue); }
    var en = orig.get(n), row = T[norm(en)];
    var want = lang !== "en" && row ? en.replace(norm(en), row[IDX[lang]]) : en;
    if (n.nodeValue !== want) { mine.set(n, want); n.nodeValue = want; }
  }
  function doTree(root) {
    if (root.nodeType === 3) return doNode(root);
    if (root.nodeType !== 1) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) doNode(n);
    var els = root.querySelectorAll ? root.querySelectorAll("[placeholder]") : [];
    for (var i = 0; i < els.length; i++) {
      var e = els[i];
      if (!origAttr.has(e)) origAttr.set(e, e.getAttribute("placeholder"));
      var en = origAttr.get(e), row = T[norm(en)];
      e.setAttribute("placeholder", lang !== "en" && row ? row[IDX[lang]] : en);
    }
  }
  var busy = false;
  function apply() {
    busy = true;
    document.documentElement.lang = lang;
    doTree(document.body);
    var b = document.querySelectorAll(".langsw button");
    for (var i = 0; i < b.length; i++) b[i].setAttribute("aria-pressed", String(b[i].dataset.lang === lang));
    busy = false;
  }
  function setLang(l) {
    lang = l === "hi" || l === "mr" ? l : "en";
    try { localStorage.setItem("care_lang", lang); } catch (e) {}
    apply();
    document.dispatchEvent(new CustomEvent("care:lang", { detail: lang }));
  }

  function mount() {
    var css = document.createElement("style");
    css.textContent = ".langsw{display:inline-flex;border:1px solid #dbe5ea;border-radius:999px;overflow:hidden;background:#fff;flex:none}" +
      ".langsw button{border:0;background:none;padding:6px 11px;font:inherit;font-size:13.5px;color:#12344d;cursor:pointer;min-height:32px}" +
      ".langsw button[aria-pressed=true]{background:#12344d;color:#fff}" +
      ".langsw button:focus-visible{outline:2px solid #0f8a8a;outline-offset:-2px}";
    document.head.appendChild(css);
    var box = document.createElement("div");
    box.className = "langsw"; box.setAttribute("role", "group"); box.setAttribute("aria-label", "Language"); box.setAttribute("data-no-i18n", "");
    [["en", "English"], ["hi", "हिंदी"], ["mr", "मराठी"]].forEach(function (x) {
      var b = document.createElement("button"); b.type = "button"; b.dataset.lang = x[0]; b.textContent = x[1]; b.lang = x[0];
      b.addEventListener("click", function () { setLang(x[0]); });
      box.appendChild(b);
    });
    var host = document.querySelector("[data-lang-switch]") || document.querySelector(".top .wrap") || document.body;
    host.appendChild(box);
    apply();
    // text that scripts add later (doctor cards, messages) is translated as it appears
    new MutationObserver(function (list) {
      if (busy) return;
      busy = true;
      for (var i = 0; i < list.length; i++) {
        var m = list[i];
        if (m.type === "characterData" && mine.get(m.target) !== m.target.nodeValue) { orig.delete(m.target); doNode(m.target); }
        for (var j = 0; j < m.addedNodes.length; j++) doTree(m.addedNodes[j]);
      }
      busy = false;
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  window.CARE_I18N = { tr: tr, get lang() { return lang; }, setLang: setLang, table: T };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
