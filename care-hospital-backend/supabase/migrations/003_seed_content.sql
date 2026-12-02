-- Starting content: hospital facts for the chatbot, FAQs, message wording, Hindi / Marathi speciality names.
-- Only facts the hospital has given are used. Hindi and Marathi wording is marked reviewed = false
-- until someone at the hospital has read it.

insert into public.website_content (section, title, content, language, is_published) values
 ('info_name', 'Name', 'Care Multispeciality Hospital', 'en', true),
 ('info_address', 'Address', 'Ground floor, New Taj Building, near Chirag Nagar Police Station, opposite Naval Park, Ghatkopar (West), Mumbai 400086', 'en', true),
 ('info_phone', 'Phone', '80979 96418 and 82658 97786. WhatsApp: 80979 96418', 'en', true),
 ('info_email', 'Email', 'carehospital007@gmail.com', 'en', true),
 ('info_emergency', 'Emergency', 'Emergency service is open 24 hours, every day. In an emergency call 80979 96418 or come straight to the hospital. The hospital does not have its own ambulance; for an ambulance call 108.', 'en', true),
 ('info_opd', 'OPD', 'OPD runs Monday to Saturday. Each doctor has their own timing; some see patients by appointment only.', 'en', true),
 ('info_facilities', 'Facilities', '24x7 emergency service, OPD consulting rooms, operation theatre, general ward and deluxe room, laboratory, sonography, pharmacy, waiting areas.', 'en', true),
 ('info_booking', 'Booking', 'Book on the website, call 80979 96418, or send a WhatsApp message to 80979 96418. A website booking is a request; the hospital confirms it.', 'en', true);

insert into public.chatbot_faqs (question, answer, language, category, reviewed) values
 ('Where is the hospital?', 'Care Multispeciality Hospital is on the ground floor of New Taj Building, near Chirag Nagar Police Station, opposite Naval Park, Ghatkopar (West), Mumbai 400086.', 'en', 'contact', true),
 ('What is the phone number?', 'Call 80979 96418 or 82658 97786. You can also WhatsApp 80979 96418.', 'en', 'contact', true),
 ('Is the hospital open at night?', 'Emergency service is open 24 hours, every day. OPD doctors sit Monday to Saturday at their own timings.', 'en', 'timing', true),
 ('How do I book an appointment?', 'Use the booking form on this website, call 80979 96418, or WhatsApp 80979 96418. A website booking is a request and the hospital confirms it.', 'en', 'booking', true),
 ('Can I cancel or change my appointment?', 'Yes. Sign in on the patient page to cancel or ask for a new time, or call 80979 96418.', 'en', 'booking', true),
 ('Do you have an ambulance?', 'The hospital does not have its own ambulance. For an ambulance call 108. The emergency service at the hospital is open 24 hours.', 'en', 'facility', true),
 ('Is there a pharmacy?', 'Yes, there is a pharmacy at the hospital.', 'en', 'facility', true),
 ('Which tests are done at the hospital?', 'The hospital has a laboratory and sonography. For a particular test please call 80979 96418 to check.', 'en', 'facility', true),
 ('Do you accept health insurance?', 'Please call 80979 96418 to check about insurance for your case.', 'en', 'billing', true),

 ('अस्पताल कहाँ है?', 'केयर मल्टीस्पेशलिटी हॉस्पिटल न्यू ताज बिल्डिंग के ग्राउंड फ्लोर पर है, चिराग नगर पुलिस स्टेशन के पास, नेवल पार्क के सामने, घाटकोपर (पश्चिम), मुंबई 400086.', 'hi', 'contact', false),
 ('फोन नंबर क्या है?', '80979 96418 या 82658 97786 पर कॉल करें। 80979 96418 पर WhatsApp भी कर सकते हैं।', 'hi', 'contact', false),
 ('क्या अस्पताल रात में खुला रहता है?', 'इमरजेंसी सेवा हर दिन 24 घंटे खुली है। OPD के डॉक्टर सोमवार से शनिवार अपने-अपने समय पर बैठते हैं।', 'hi', 'timing', false),
 ('अपॉइंटमेंट कैसे बुक करें?', 'इस वेबसाइट का बुकिंग फॉर्म भरें, 80979 96418 पर कॉल करें, या 80979 96418 पर WhatsApp करें। वेबसाइट की बुकिंग एक अनुरोध है, अस्पताल उसे कन्फर्म करता है।', 'hi', 'booking', false),
 ('क्या मैं अपॉइंटमेंट रद्द कर सकता हूँ या समय बदल सकता हूँ?', 'हाँ। मरीज़ पेज पर साइन इन करके रद्द करें या नया समय माँगें, या 80979 96418 पर कॉल करें।', 'hi', 'booking', false),
 ('क्या एम्बुलेंस है?', 'अस्पताल की अपनी एम्बुलेंस नहीं है। एम्बुलेंस के लिए 108 पर कॉल करें। अस्पताल की इमरजेंसी सेवा 24 घंटे खुली है।', 'hi', 'facility', false),
 ('क्या दवा की दुकान है?', 'हाँ, अस्पताल में फार्मेसी है।', 'hi', 'facility', false),
 ('अस्पताल में कौन-सी जाँचें होती हैं?', 'अस्पताल में लैबोरेटरी और सोनोग्राफी है। किसी खास जाँच के लिए 80979 96418 पर कॉल करके पूछ लें।', 'hi', 'facility', false),
 ('क्या हेल्थ इंश्योरेंस चलता है?', 'अपने केस में इंश्योरेंस के बारे में जानने के लिए 80979 96418 पर कॉल करें।', 'hi', 'billing', false),

 ('हॉस्पिटल कुठे आहे?', 'केअर मल्टीस्पेशालिटी हॉस्पिटल न्यू ताज बिल्डिंगच्या तळमजल्यावर आहे, चिराग नगर पोलीस स्टेशनजवळ, नेव्हल पार्कसमोर, घाटकोपर (पश्चिम), मुंबई 400086.', 'mr', 'contact', false),
 ('फोन नंबर काय आहे?', '80979 96418 किंवा 82658 97786 वर कॉल करा. 80979 96418 वर WhatsApp सुद्धा करू शकता.', 'mr', 'contact', false),
 ('हॉस्पिटल रात्री उघडे असते का?', 'इमर्जन्सी सेवा दररोज 24 तास सुरू असते. OPD चे डॉक्टर सोमवार ते शनिवार आपापल्या वेळेत बसतात.', 'mr', 'timing', false),
 ('अपॉइंटमेंट कशी बुक करायची?', 'या वेबसाइटवरील बुकिंग फॉर्म भरा, 80979 96418 वर कॉल करा, किंवा 80979 96418 वर WhatsApp करा. वेबसाइटवरील बुकिंग ही विनंती असते, हॉस्पिटल ती कन्फर्म करते.', 'mr', 'booking', false),
 ('मी अपॉइंटमेंट रद्द करू शकतो किंवा वेळ बदलू शकतो का?', 'हो. रुग्ण पेजवर साइन इन करून रद्द करा किंवा नवीन वेळ मागा, किंवा 80979 96418 वर कॉल करा.', 'mr', 'booking', false),
 ('रुग्णवाहिका आहे का?', 'हॉस्पिटलची स्वतःची रुग्णवाहिका नाही. रुग्णवाहिकेसाठी 108 वर कॉल करा. हॉस्पिटलची इमर्जन्सी सेवा 24 तास सुरू असते.', 'mr', 'facility', false),
 ('औषधांचे दुकान आहे का?', 'हो, हॉस्पिटलमध्ये फार्मसी आहे.', 'mr', 'facility', false),
 ('हॉस्पिटलमध्ये कोणत्या तपासण्या होतात?', 'हॉस्पिटलमध्ये लॅबोरेटरी आणि सोनोग्राफी आहे. एखाद्या विशिष्ट तपासणीसाठी 80979 96418 वर कॉल करून विचारा.', 'mr', 'facility', false),
 ('हेल्थ इन्शुरन्स चालतो का?', 'तुमच्या केसमध्ये इन्शुरन्सबद्दल जाणून घेण्यासाठी 80979 96418 वर कॉल करा.', 'mr', 'billing', false);

-- {name} {doctor} {date} {time} {ref} are filled in by the system
insert into public.message_templates (type, lang, body, reviewed) values
 ('requested', 'en', 'Care Multispeciality Hospital: Dear {name}, we have your appointment request with {doctor} for {date}{time}. Ref {ref}. We will confirm it shortly. Help: 8097996418', true),
 ('confirmed', 'en', 'Care Multispeciality Hospital: Dear {name}, your appointment with {doctor} on {date}{time} is confirmed. Ref {ref}. Help: 8097996418', true),
 ('cancelled', 'en', 'Care Multispeciality Hospital: Dear {name}, your appointment with {doctor} on {date}{time} is cancelled. Ref {ref}. To book again call 8097996418', true),
 ('rescheduled', 'en', 'Care Multispeciality Hospital: Dear {name}, your appointment with {doctor} is now on {date}{time}. Ref {ref}. Help: 8097996418', true),
 ('reschedule_rejected', 'en', 'Care Multispeciality Hospital: Dear {name}, we could not move your appointment. It stays on {date}{time} with {doctor}. Ref {ref}. Please call 8097996418', true),
 ('reminder', 'en', 'Care Multispeciality Hospital: Reminder, {name}. Your appointment with {doctor} is tomorrow, {date}{time}. Ref {ref}. Help: 8097996418', true),
 ('payment_success', 'en', 'Care Multispeciality Hospital: Dear {name}, we received your online payment for the appointment with {doctor} on {date}{time}. Ref {ref}.', true),
 ('payment_failed', 'en', 'Care Multispeciality Hospital: Dear {name}, your online payment for ref {ref} did not go through. No money is kept by the hospital. You can try again or pay at the hospital.', true),

 ('requested', 'hi', 'केयर मल्टीस्पेशलिटी हॉस्पिटल: {name} जी, {doctor} के साथ {date}{time} की अपॉइंटमेंट का अनुरोध मिल गया है। रेफ {ref}. हम जल्द कन्फर्म करेंगे। मदद: 8097996418', false),
 ('confirmed', 'hi', 'केयर मल्टीस्पेशलिटी हॉस्पिटल: {name} जी, {doctor} के साथ {date}{time} की आपकी अपॉइंटमेंट कन्फर्म है। रेफ {ref}. मदद: 8097996418', false),
 ('cancelled', 'hi', 'केयर मल्टीस्पेशलिटी हॉस्पिटल: {name} जी, {doctor} के साथ {date}{time} की आपकी अपॉइंटमेंट रद्द हो गई है। रेफ {ref}. दोबारा बुक करने के लिए 8097996418 पर कॉल करें', false),
 ('rescheduled', 'hi', 'केयर मल्टीस्पेशलिटी हॉस्पिटल: {name} जी, {doctor} के साथ आपकी अपॉइंटमेंट अब {date}{time} को है। रेफ {ref}. मदद: 8097996418', false),
 ('reschedule_rejected', 'hi', 'केयर मल्टीस्पेशलिटी हॉस्पिटल: {name} जी, हम आपकी अपॉइंटमेंट का समय नहीं बदल पाए। वह {date}{time} को {doctor} के साथ ही रहेगी। रेफ {ref}. कृपया 8097996418 पर कॉल करें', false),
 ('reminder', 'hi', 'केयर मल्टीस्पेशलिटी हॉस्पिटल: {name} जी, याद दिला रहे हैं। {doctor} के साथ आपकी अपॉइंटमेंट कल {date}{time} को है। रेफ {ref}. मदद: 8097996418', false),
 ('payment_success', 'hi', 'केयर मल्टीस्पेशलिटी हॉस्पिटल: {name} जी, {doctor} के साथ {date}{time} की अपॉइंटमेंट का ऑनलाइन भुगतान मिल गया है। रेफ {ref}.', false),
 ('payment_failed', 'hi', 'केयर मल्टीस्पेशलिटी हॉस्पिटल: {name} जी, रेफ {ref} का ऑनलाइन भुगतान पूरा नहीं हुआ। अस्पताल ने कोई पैसा नहीं रखा है। आप दोबारा कोशिश कर सकते हैं या अस्पताल में भुगतान कर सकते हैं।', false),

 ('requested', 'mr', 'केअर मल्टीस्पेशालिटी हॉस्पिटल: {name}, {doctor} यांच्याकडे {date}{time} च्या अपॉइंटमेंटची विनंती मिळाली आहे. रेफ {ref}. आम्ही लवकरच कन्फर्म करू. मदत: 8097996418', false),
 ('confirmed', 'mr', 'केअर मल्टीस्पेशालिटी हॉस्पिटल: {name}, {doctor} यांच्याकडे {date}{time} ची तुमची अपॉइंटमेंट कन्फर्म आहे. रेफ {ref}. मदत: 8097996418', false),
 ('cancelled', 'mr', 'केअर मल्टीस्पेशालिटी हॉस्पिटल: {name}, {doctor} यांच्याकडे {date}{time} ची तुमची अपॉइंटमेंट रद्द झाली आहे. रेफ {ref}. पुन्हा बुक करण्यासाठी 8097996418 वर कॉल करा', false),
 ('rescheduled', 'mr', 'केअर मल्टीस्पेशालिटी हॉस्पिटल: {name}, {doctor} यांच्याकडे तुमची अपॉइंटमेंट आता {date}{time} ला आहे. रेफ {ref}. मदत: 8097996418', false),
 ('reschedule_rejected', 'mr', 'केअर मल्टीस्पेशालिटी हॉस्पिटल: {name}, आम्ही तुमच्या अपॉइंटमेंटची वेळ बदलू शकलो नाही. ती {date}{time} ला {doctor} यांच्याकडेच राहील. रेफ {ref}. कृपया 8097996418 वर कॉल करा', false),
 ('reminder', 'mr', 'केअर मल्टीस्पेशालिटी हॉस्पिटल: {name}, आठवण. {doctor} यांच्याकडे तुमची अपॉइंटमेंट उद्या {date}{time} ला आहे. रेफ {ref}. मदत: 8097996418', false),
 ('payment_success', 'mr', 'केअर मल्टीस्पेशालिटी हॉस्पिटल: {name}, {doctor} यांच्याकडे {date}{time} च्या अपॉइंटमेंटचे ऑनलाइन पेमेंट मिळाले आहे. रेफ {ref}.', false),
 ('payment_failed', 'mr', 'केअर मल्टीस्पेशालिटी हॉस्पिटल: {name}, रेफ {ref} चे ऑनलाइन पेमेंट पूर्ण झाले नाही. हॉस्पिटलने कोणतेही पैसे ठेवलेले नाहीत. तुम्ही पुन्हा प्रयत्न करू शकता किंवा हॉस्पिटलमध्ये पैसे भरू शकता.', false);

insert into public.speciality_i18n (speciality_id, language, name)
select s.id, v.language, v.name
  from (values
   ('Physician','hi','फिजिशियन (सामान्य चिकित्सा)'), ('Physician','mr','फिजिशियन (सामान्य औषधोपचार)'),
   ('General Surgery','hi','जनरल सर्जरी'), ('General Surgery','mr','जनरल सर्जरी'),
   ('Gynecology','hi','स्त्री रोग'), ('Gynecology','mr','स्त्रीरोग'),
   ('Dermatology','hi','त्वचा रोग'), ('Dermatology','mr','त्वचारोग'),
   ('Orthopedic Surgery','hi','हड्डी रोग सर्जरी'), ('Orthopedic Surgery','mr','अस्थिरोग शस्त्रक्रिया'),
   ('Chest Physician','hi','छाती रोग विशेषज्ञ'), ('Chest Physician','mr','छातीरोग तज्ज्ञ'),
   ('ENT','hi','कान-नाक-गला (ENT)'), ('ENT','mr','कान-नाक-घसा (ENT)'),
   ('Pediatrics','hi','बाल रोग'), ('Pediatrics','mr','बालरोग'),
   ('Pediatric Surgery','hi','बाल शल्य चिकित्सा'), ('Pediatric Surgery','mr','बाल शस्त्रक्रिया'),
   ('Cardiology','hi','हृदय रोग'), ('Cardiology','mr','हृदयरोग'),
   ('Nephrology','hi','किडनी रोग (नेफ्रोलॉजी)'), ('Nephrology','mr','मूत्रपिंड विकार (नेफ्रोलॉजी)'),
   ('Physiotherapy','hi','फिजियोथेरेपी'), ('Physiotherapy','mr','फिजिओथेरपी'),
   ('Psychiatry','hi','मनोचिकित्सा'), ('Psychiatry','mr','मानसोपचार'),
   ('Urology','hi','मूत्र रोग (यूरोलॉजी)'), ('Urology','mr','मूत्ररोग (युरोलॉजी)'),
   ('Gastroenterology','hi','पेट व लिवर रोग (गैस्ट्रोएंटरोलॉजी)'), ('Gastroenterology','mr','पोट व यकृत विकार (गॅस्ट्रोएन्टेरोलॉजी)'),
   ('Neuro & Spine Surgery','hi','न्यूरो व स्पाइन सर्जरी'), ('Neuro & Spine Surgery','mr','मेंदू व मणका शस्त्रक्रिया'),
   ('Oncology','hi','कैंसर रोग (ऑन्कोलॉजी)'), ('Oncology','mr','कर्करोग (ऑन्कोलॉजी)')
  ) as v(en, language, name)
  join public.specialities s on s.name = v.en;
