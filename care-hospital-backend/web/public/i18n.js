/* Language switch for the public pages: English, Hindi, Marathi.
   The page stays written in English; this file swaps visible text using the table below.
   Medical abbreviations, phone numbers and official identifiers remain unchanged.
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
    "WhatsApp us": ["व्हाट्सऐप पर संपर्क करें", "व्हॉट्सअॅपवर संपर्क करा"],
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
    "The hospital may call or WhatsApp me about this appointment.": ["अस्पताल इस अपॉइंटमेंट के बारे में मुझे कॉल या व्हाट्सऐप कर सकता है।", "या अपॉइंटमेंटबद्दल हॉस्पिटल मला कॉल किंवा व्हॉट्सअॅप करू शकते."],
    "Request appointment": ["अपॉइंटमेंट का अनुरोध भेजें", "अपॉइंटमेंटची विनंती पाठवा"],
    "Not sure which doctor? We will call you": ["पता नहीं कौन-सा डॉक्टर? हम आपको कॉल करेंगे", "कोणते डॉक्टर ते माहीत नाही? आम्ही तुम्हाला कॉल करू"],
    "Leave your number and tell us the problem. Our front desk will call and guide you.": ["अपना नंबर छोड़ें और तकलीफ़ बताएँ। हमारा फ्रंट डेस्क कॉल करके आपको सही डॉक्टर बताएगा।", "तुमचा नंबर द्या आणि त्रास सांगा. आमचा फ्रंट डेस्क कॉल करून मार्गदर्शन करेल."],
    "Your name": ["आपका नाम", "तुमचे नाव"],
    "Yes, the hospital may call or WhatsApp me on this number.": ["हाँ, अस्पताल मुझे इस नंबर पर कॉल या व्हाट्सऐप कर सकता है।", "हो, हॉस्पिटल मला या नंबरवर कॉल किंवा व्हॉट्सअॅप करू शकते."],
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
    "Language": ["भाषा", "भाषा"],
    "Please complete this field.": ["कृपया यह जानकारी भरें।", "कृपया ही माहिती भरा."],
    "Please enter a valid value.": ["कृपया मान्य जानकारी दर्ज करें।", "कृपया वैध माहिती भरा."],
    "Please enter an age between 0 and 120.": ["कृपया 0 से 120 के बीच की उम्र दर्ज करें।", "कृपया 0 ते 120 मधील वय लिहा."],
    "cash": ["नकद", "रोख"],
    "upi": ["UPI", "UPI"],
    "card": ["कार्ड", "कार्ड"],
    "bank": ["बैंक", "बँक"],
    "online": ["ऑनलाइन", "ऑनलाइन"],
    "payment": ["भुगतान", "पेमेंट"],
    "refund": ["रिफंड", "परतावा"],
    "whatsapp": ["व्हाट्सऐप", "व्हॉट्सअॅप"],
    "sms": ["SMS", "SMS"],
    "email": ["ईमेल", "ईमेल"],
    "Ground floor, New Taj Building, near Chirag Nagar Police Station, Ghatkopar (W), Mumbai 400086": ["ग्राउंड फ्लोर, न्यू ताज बिल्डिंग, चिराग नगर पुलिस स्टेशन के पास, घाटकोपर (पश्चिम), मुंबई 400086", "तळमजला, न्यू ताज बिल्डिंग, चिराग नगर पोलीस स्टेशनजवळ, घाटकोपर (पश्चिम), मुंबई 400086"],
    "My appointments | Care Multispeciality Hospital": ["मेरी अपॉइंटमेंट | केयर मल्टीस्पेशलिटी हॉस्पिटल", "माझ्या अपॉइंटमेंट | केअर मल्टीस्पेशालिटी हॉस्पिटल"],
    "Privacy | Care Multispeciality Hospital": ["गोपनीयता | केयर मल्टीस्पेशलिटी हॉस्पिटल", "गोपनीयता | केअर मल्टीस्पेशालिटी हॉस्पिटल"],
    "Your privacy": ["आपकी गोपनीयता", "तुमची गोपनीयता"],
    "Back to the website": ["वेबसाइट पर वापस जाएँ", "वेबसाइटवर परत जा"],
    "← Back to the website": ["← वेबसाइट पर वापस जाएँ", "← वेबसाइटवर परत जा"],
    "This page explains what Care Multispeciality Hospital does with the details you give on this website.": ["यह पृष्ठ बताता है कि इस वेबसाइट पर दी गई आपकी जानकारी का केयर मल्टीस्पेशलिटी हॉस्पिटल किस प्रकार उपयोग करता है।", "या वेबसाइटवर दिलेल्या तुमच्या माहितीचा केअर मल्टीस्पेशालिटी हॉस्पिटल कसा वापर करते, हे या पृष्ठावर सांगितले आहे."],
    "What we ask for": ["हम कौन-सी जानकारी माँगते हैं", "आम्ही कोणती माहिती विचारतो"],
    "When you request an appointment or a call back, we ask for the patient's name and mobile number. You may also give age, gender, the doctor you want, the date, and a short note about the problem.": ["अपॉइंटमेंट या कॉल बैक का अनुरोध करने पर हम मरीज़ का नाम और मोबाइल नंबर माँगते हैं। आप उम्र, लिंग, पसंदीदा डॉक्टर, तारीख और तकलीफ़ के बारे में छोटा-सा नोट भी दे सकते हैं।", "अपॉइंटमेंट किंवा कॉल बॅकची विनंती करताना आम्ही रुग्णाचे नाव आणि मोबाइल नंबर विचारतो. तुम्ही वय, लिंग, तुम्हाला हव्या असलेल्या डॉक्टरांचे नाव, तारीख आणि त्रासाबद्दल छोटी नोंदही देऊ शकता."],
    "Why we need it": ["हमें यह जानकारी क्यों चाहिए", "आम्हाला ही माहिती का हवी"],
    "We use these details to call you, confirm your appointment and keep the hospital's record of your visit. We do not sell your details or share them with advertisers.": ["हम इस जानकारी का उपयोग आपको कॉल करने, आपकी अपॉइंटमेंट की पुष्टि करने और अस्पताल में आपकी मुलाकात का रिकॉर्ड रखने के लिए करते हैं। हम आपकी जानकारी न तो बेचते हैं और न ही विज्ञापनदाताओं के साथ साझा करते हैं।", "तुम्हाला कॉल करण्यासाठी, अपॉइंटमेंट निश्चित करण्यासाठी आणि हॉस्पिटलमधील भेटीची नोंद ठेवण्यासाठी आम्ही या माहितीचा वापर करतो. आम्ही तुमची माहिती विकत नाही किंवा जाहिरातदारांसोबत शेअर करत नाही."],
    "Who can see it": ["इसे कौन देख सकता है", "ही माहिती कोण पाहू शकते"],
    "Only hospital staff who need it for your care, appointment or bill. Each staff member has a personal login, and the system records who opened or changed a record.": ["केवल वही अस्पताल कर्मचारी इसे देख सकते हैं जिन्हें आपकी देखभाल, अपॉइंटमेंट या बिल के लिए इसकी ज़रूरत है। हर कर्मचारी का अपना लॉगिन है और सिस्टम रिकॉर्ड करता है कि किसने रिकॉर्ड खोला या बदला।", "तुमच्या उपचार, अपॉइंटमेंट किंवा बिलासाठी आवश्यक असलेले हॉस्पिटल कर्मचारीच ही माहिती पाहू शकतात. प्रत्येक कर्मचाऱ्याचे वैयक्तिक लॉगिन असते आणि कोणी नोंद उघडली किंवा बदलली याची नोंद सिस्टम ठेवते."],
    "Calls and WhatsApp messages": ["कॉल और व्हाट्सऐप संदेश", "कॉल आणि व्हॉट्सअॅप संदेश"],
    "We contact you about anything other than your own appointment only if you tick the permission box. You can withdraw that permission at any time by telling the front desk.": ["आपकी अपॉइंटमेंट के अलावा किसी अन्य विषय पर हम आपसे तभी संपर्क करेंगे जब आप सहमति वाला बॉक्स चुनेंगे। फ्रंट डेस्क को बताकर आप किसी भी समय अपनी सहमति वापस ले सकते हैं।", "तुमच्या अपॉइंटमेंटव्यतिरिक्त इतर कोणत्याही विषयासाठी आम्ही तुमच्याशी संपर्क फक्त तुम्ही संमतीचा पर्याय निवडल्यास करू. फ्रंट डेस्कला सांगून तुम्ही ही संमती कधीही मागे घेऊ शकता."],
    "Where it is kept": ["जानकारी कहाँ रखी जाती है", "माहिती कुठे ठेवली जाते"],
    "Your details are stored in the hospital's online record system, which is protected by passwords and access rules.": ["आपकी जानकारी अस्पताल के ऑनलाइन रिकॉर्ड सिस्टम में रखी जाती है, जो पासवर्ड और पहुँच-नियमों से सुरक्षित है।", "तुमची माहिती हॉस्पिटलच्या ऑनलाइन रेकॉर्ड सिस्टममध्ये साठवली जाते. ती पासवर्ड आणि प्रवेश-नियमांनी सुरक्षित आहे."],
    "Correcting or removing your details": ["अपनी जानकारी सुधारना या हटाना", "तुमची माहिती दुरुस्त करणे किंवा काढून टाकणे"],
    "Call": ["कॉल करें", "कॉल करा"],
    "or write to": ["या ईमेल करें", "किंवा ईमेल करा"],
    ". Records of treatment and bills may need to be kept for the period the law requires.": ["। इलाज और बिल के रिकॉर्ड कानून द्वारा तय अवधि तक रखने पड़ सकते हैं।", ". उपचार आणि बिलांच्या नोंदी कायद्याने ठरवलेल्या कालावधीपर्यंत ठेवाव्या लागू शकतात."],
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
    "Oncology": ["कैंसर रोग (ऑन्कोलॉजी)", "कर्करोग (ऑन्कोलॉजी)"],
    "Dr. Hussain Ahmed Siddiqui": ["डॉ. हुसैन अहमद सिद्दीकी", "डॉ. हुसेन अहमद सिद्दीकी"],
    "Dr. Nazia Bhatti": ["डॉ. नाज़िया भट्टी", "डॉ. नाजिया भट्टी"],
    "Dr. Rajeev Naik": ["डॉ. राजीव नाइक", "डॉ. राजीव नाईक"],
    "Dr. Sonam Devlekar": ["डॉ. सोनम देवलेकर", "डॉ. सोनम देवलेकर"],
    "Dr. Suyog Shetye": ["डॉ. सुयोग शेट्ये", "डॉ. सुयोग शेट्ये"],
    "Dr. Swapnadeep S. Thale": ["डॉ. स्वप्नदीप एस. थले", "डॉ. स्वप्नदीप एस. थळे"],
    "Dr. Disha Jain": ["डॉ. दिशा जैन", "डॉ. दिशा जैन"],
    "Dr. Vinit R. Dhadke": ["डॉ. विनीत आर. धड़के", "डॉ. विनित आर. धडके"],
    "Dr. Snehal Hadawale": ["डॉ. स्नेहल हडावले", "डॉ. स्नेहल हडावले"],
    "Dr. Swapnil Tambe": ["डॉ. स्वप्निल तांबे", "डॉ. स्वप्निल तांबे"],
    "Dr. Amey Adate": ["डॉ. अमेय अडाते", "डॉ. अमेय अडाते"],
    "Dr. Neel S. Mehta": ["डॉ. नील एस. मेहता", "डॉ. नील एस. मेहता"],
    "Dr. Tanvi Bhatt": ["डॉ. तन्वी भट्ट", "डॉ. तन्वी भट्ट"],
    "Dr. Kishorilal D. Gyani": ["डॉ. किशोरीलाल डी. ज्ञानी", "डॉ. किशोरीलाल डी. ज्ञानी"],
    "Dr. Prashant Jain": ["डॉ. प्रशांत जैन", "डॉ. प्रशांत जैन"],
    "Dr. Mehta": ["डॉ. मेहता", "डॉ. मेहता"],
    "Dr. Deepak Shejol": ["डॉ. दीपक शेजोल", "डॉ. दीपक शेजोल"],
    "Dr. Amjad Pathan": ["डॉ. अमजद पठान", "डॉ. अमजद पठान"],
    "Dr. Sandeep Bhurke": ["डॉ. संदीप भुरके", "डॉ. संदीप भुरके"],
    "Dr. Meeta Sharma": ["डॉ. मीता शर्मा", "डॉ. मीता शर्मा"],
    "Dr. Aslam Khan": ["डॉ. असलम खान", "डॉ. असलम खान"],
    "Dr. Rushab Daga": ["डॉ. रुशभ दागा", "डॉ. रुशभ दागा"],
    "Dr. Rishikesh N. Malokar": ["डॉ. ऋषिकेश एन. मालोकार", "डॉ. ऋषिकेश एन. मालोकार"],
    "Dr. Sachet Chandak": ["डॉ. सचेत चांडक", "डॉ. सचेत चांडक"],
    "Dr. Mazhar Khan Mulla": ["डॉ. मज़हर खान मुल्ला", "डॉ. मझर खान मुल्ला"],
    "Dr. Prakash Palave": ["डॉ. प्रकाश पळवे", "डॉ. प्रकाश पळवे"],
    "Dr. Deep Vora": ["डॉ. दीप वोरा", "डॉ. दीप वोरा"],
    "Mon–Sat: 3–5 pm; 8–10 pm by appointment": ["सोम–शनि: दोपहर 3–5 बजे; रात 8–10 बजे, अपॉइंटमेंट लेकर", "सोम–शनि: दुपारी 3–5; रात्री 8–10, अपॉइंटमेंट घेऊन"],
    "Mon–Sat: 6–7 pm": ["सोम–शनि: शाम 6–7 बजे", "सोम–शनि: संध्याकाळी 6–7 वाजता"],
    "Mon–Sat: 9–10 pm": ["सोम–शनि: रात 9–10 बजे", "सोम–शनि: रात्री 9–10 वाजता"],
    "Mon–Sat: 4:30–5:30 pm": ["सोम–शनि: शाम 4:30–5:30 बजे", "सोम–शनि: संध्याकाळी 4:30–5:30 वाजता"],
    "Mon, Tue & Thu: 7–8 pm": ["सोमवार, मंगलवार और गुरुवार: शाम 7–8 बजे", "सोमवार, मंगळवार आणि गुरुवार: संध्याकाळी 7–8 वाजता"],
    "Mon–Sat: 4:30–6 pm; Tue: 1–2 pm": ["सोम–शनि: शाम 4:30–6 बजे; मंगलवार: दोपहर 1–2 बजे", "सोम–शनि: संध्याकाळी 4:30–6 वाजता; मंगळवार: दुपारी 1–2 वाजता"],
    "Mon–Sat: 3–5 pm": ["सोम–शनि: दोपहर 3–5 बजे", "सोम–शनि: दुपारी 3–5 वाजता"],
    "2–3 pm by appointment": ["दोपहर 2–3 बजे, अपॉइंटमेंट लेकर", "दुपारी 2–3 वाजता, अपॉइंटमेंट घेऊन"],
    "Mon–Sat: 2–3 pm by appointment": ["सोम–शनि: दोपहर 2–3 बजे, अपॉइंटमेंट लेकर", "सोम–शनि: दुपारी 2–3 वाजता, अपॉइंटमेंट घेऊन"],
    "Mon–Sat: 9:30–10:30 pm": ["सोम–शनि: रात 9:30–10:30 बजे", "सोम–शनि: रात्री 9:30–10:30 वाजता"],
    "Mon–Sat: 7–8 pm": ["सोम–शनि: शाम 7–8 बजे", "सोम–शनि: संध्याकाळी 7–8 वाजता"],
    "Mon–Sat: by appointment": ["सोम–शनि: अपॉइंटमेंट लेकर", "सोम–शनि: अपॉइंटमेंट घेऊन"],
    "Mon–Sat: 8–9 pm": ["सोम–शनि: रात 8–9 बजे", "सोम–शनि: रात्री 8–9 वाजता"],
    "Mon–Sat: 5:30–6:30 pm": ["सोम–शनि: शाम 5:30–6:30 बजे", "सोम–शनि: संध्याकाळी 5:30–6:30 वाजता"],
    "Mon–Sat: 6–7 pm by appointment": ["सोम–शनि: शाम 6–7 बजे, अपॉइंटमेंट लेकर", "सोम–शनि: संध्याकाळी 6–7 वाजता, अपॉइंटमेंट घेऊन"],
    "Mon–Sat: 9–10 am": ["सोम–शनि: सुबह 9–10 बजे", "सोम–शनि: सकाळी 9–10 वाजता"],
    "Mon–Sat: 12:30–1:30 pm": ["सोम–शनि: दोपहर 12:30–1:30 बजे", "सोम–शनि: दुपारी 12:30–1:30 वाजता"],
    "Daily by appointment": ["रोज़ अपॉइंटमेंट लेकर", "दररोज अपॉइंटमेंट घेऊन"]
  };
  var IDX = { hi: 0, mr: 1 };
  var LOCALES = { en: "en-IN", hi: "hi-IN", mr: "mr-IN" };
  var NUMBERING_SYSTEMS = { en: "latn", hi: "deva", mr: "deva" };
  var lang = "en";
  var origTitle = document.title;
  try { var saved = localStorage.getItem("care_lang"); if (saved === "hi" || saved === "mr") lang = saved; } catch (e) {}

  var orig = new WeakMap();           // text node -> its English text
  var origAttr = new WeakMap();       // element -> English placeholder
  var mine = new WeakMap();           // text node -> the text this file last wrote into it
  var norm = function (s) { return s.replace(/\s+/g, " ").trim(); };

  function formatNumber(value, language, options) {
    var code = LOCALES[language] ? language : "en";
    return new Intl.NumberFormat(LOCALES[code], Object.assign({}, options || {}, { numberingSystem: NUMBERING_SYSTEMS[code] })).format(value);
  }
  function formatDate(value, language, options) {
    var code = LOCALES[language] ? language : "en";
    return new Intl.DateTimeFormat(LOCALES[code], Object.assign({}, options || {}, { numberingSystem: NUMBERING_SYSTEMS[code] })).format(value);
  }
  function localizeDigits(value, language) {
    if (typeof value !== "string" || language === "en") return value;
    var protectedValues = [];
    function protect(candidate) {
      if (protectedValues.length >= 0x1900) return candidate;
      var marker = String.fromCharCode(0xe000 + protectedValues.length);
      protectedValues.push(candidate);
      return marker;
    }
    var protectedText = value
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, protect)
      .replace(/\+?\d[\d\s().-]*\d/g, function (candidate) {
        return (candidate.match(/\d/g) || []).length >= 10 ? protect(candidate) : candidate;
      });
    return protectedText.replace(/\d/g, function (digit) { return formatNumber(Number(digit), language, { useGrouping: false }); })
      .replace(/[\uE000-\uF8FF]/g, function (marker) { return protectedValues[marker.charCodeAt(0) - 0xe000]; });
  }

  function tr(s) {                    // used by other scripts for text they build themselves
    var row = T[norm(s)];
    return localizeDigits(lang !== "en" && row ? s.replace(norm(s), row[IDX[lang]]) : s, lang);
  }
  function doNode(n) {
    var p = n.parentElement;
    if (!p || p.closest("script,style,[data-no-i18n]")) return;
    if (!orig.has(n)) { if (!/[A-Za-z]/.test(n.nodeValue)) return; orig.set(n, n.nodeValue); }
    var en = orig.get(n), row = T[norm(en)];
    var want = localizeDigits(lang !== "en" && row ? en.replace(norm(en), row[IDX[lang]]) : en, lang);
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
      e.setAttribute("placeholder", localizeDigits(lang !== "en" && row ? row[IDX[lang]] : en, lang));
    }
  }
  var busy = false;
  function apply() {
    busy = true;
    document.documentElement.lang = lang;
    var titleRow = T[norm(origTitle)];
    if (titleRow) document.title = lang !== "en" ? titleRow[IDX[lang]] : origTitle;
    doTree(document.body);
    var b = document.querySelectorAll(".langsw button");
    for (var i = 0; i < b.length; i++) b[i].setAttribute("aria-pressed", String(b[i].dataset.lang === lang));
    var switcher = document.querySelector(".langsw");
    if (switcher) switcher.setAttribute("aria-label", tr("Language"));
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
  window.CARE_I18N = { tr: tr, formatNumber: formatNumber, formatDate: formatDate, localizeDigits: localizeDigits, get lang() { return lang; }, setLang: setLang, table: T };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
