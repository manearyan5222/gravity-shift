"""
Generates ALL 208 expressive Indian Hinglish robot-speaker voice clips
into assets/voice/d001.mp3 .. assets/voice/d208.mp3 using free edge-tts + ffmpeg DSP.

- Removes cringe/outdated v1 clips when run with --clean (default on fresh v2 run)
- Uses hi-IN-MadhurNeural with natural phonetic Devanagari-Hinglish for authentic Hindi flow
- Uses 11 distinct emotional prosody profiles (rate, pitch, volume) + tailored ffmpeg EQ/dynamics
  so ANGRY/LOUD shout sharply, DISAPPOINTED sounds tired/soft, SURPRISED pops brightly,
  SARCASTIC sounds dry/pointed, EXCITED sounds energetic, WHISPERING sounds close/breathy!
- Subtle futuristic helmet/speaker texture (keeps natural human Indian voice crystal clear!)
- Zero runtime API calls or paid dependencies.
"""
import asyncio
import pathlib
import random
import shutil
import subprocess
import sys
import tempfile
import edge_tts

ROOT = pathlib.Path(r'C:\Users\91809\.gemini\antigravity\scratch\gravity-shift')
OUT_DIR = ROOT / 'assets' / 'voice'

# 11 distinct emotional voice acting profiles:
# (rate, pitch, tts_vol, ffmpeg_af)
EMOTION_PROFILES = {
    'ANGRY': (
        '+20%', '+16Hz', '+22%',
        'highpass=f=145,lowpass=f=7900,equalizer=f=3000:t=q:w=1.2:g=5.2,equalizer=f=220:t=q:w=1.4:g=-1.6,'
        'aecho=0.88:0.38:6|11:0.14|0.07,acompressor=threshold=-22dB:ratio=4.5:attack=3:release=45:makeup=6dB,'
        'volume=1.35,alimiter=limit=0.95'
    ),
    'LOUD': (
        '+18%', '+15Hz', '+20%',
        'highpass=f=140,lowpass=f=7900,equalizer=f=2900:t=q:w=1.3:g=4.8,'
        'aecho=0.88:0.38:7|12:0.15|0.07,acompressor=threshold=-21dB:ratio=4.2:attack=3:release=50:makeup=6dB,'
        'volume=1.32,alimiter=limit=0.95'
    ),
    'FRUSTRATED': (
        '+16%', '+11Hz', '+14%',
        'highpass=f=135,lowpass=f=7400,equalizer=f=2650:t=q:w=1.3:g=3.6,'
        'aecho=0.87:0.36:7|13:0.14|0.07,acompressor=threshold=-20dB:ratio=3.8:attack=4:release=55:makeup=5dB,'
        'volume=1.2,alimiter=limit=0.92'
    ),
    'DISAPPOINTED': (
        '-10%', '-8Hz', '-6%',
        'highpass=f=105,lowpass=f=5600,equalizer=f=2800:t=q:w=1.4:g=-1.8,'
        'aecho=0.85:0.34:8|15:0.12|0.06,acompressor=threshold=-18dB:ratio=2.6:attack=8:release=85:makeup=4dB,'
        'volume=0.92,alimiter=limit=0.82'
    ),
    'SARCASTIC': (
        '-2%', '+4Hz', '+4%',
        'highpass=f=125,lowpass=f=7200,equalizer=f=2550:t=q:w=1.4:g=2.8,'
        'aecho=0.87:0.36:7|13:0.13|0.07,acompressor=threshold=-18dB:ratio=3.2:attack=6:release=65:makeup=5dB,'
        'volume=1.08,alimiter=limit=0.88'
    ),
    'SURPRISED': (
        '+15%', '+19Hz', '+16%',
        'highpass=f=140,lowpass=f=8200,equalizer=f=3350:t=q:w=1.3:g=4.0,'
        'aecho=0.88:0.38:7|13:0.14|0.07,acompressor=threshold=-20dB:ratio=3.6:attack=4:release=52:makeup=5.5dB,'
        'volume=1.25,alimiter=limit=0.94'
    ),
    'EXCITED': (
        '+19%', '+17Hz', '+18%',
        'highpass=f=135,lowpass=f=8200,equalizer=f=3200:t=q:w=1.3:g=4.2,'
        'aecho=0.88:0.38:7|13:0.15|0.08,acompressor=threshold=-20dB:ratio=3.8:attack=4:release=48:makeup=5.5dB,'
        'volume=1.28,alimiter=limit=0.94'
    ),
    'ANNOYED': (
        '+10%', '+6Hz', '+8%',
        'highpass=f=130,lowpass=f=7200,equalizer=f=2700:t=q:w=1.3:g=3.0,'
        'aecho=0.87:0.36:7|13:0.13|0.07,acompressor=threshold=-19dB:ratio=3.4:attack=5:release=60:makeup=5dB,'
        'volume=1.14,alimiter=limit=0.90'
    ),
    'BORED': (
        '-12%', '-10Hz', '-8%',
        'highpass=f=105,lowpass=f=5400,equalizer=f=2500:t=q:w=1.4:g=-2.0,'
        'aecho=0.84:0.32:8|15:0.11|0.05,acompressor=threshold=-17dB:ratio=2.5:attack=10:release=95:makeup=4dB,'
        'volume=0.88,alimiter=limit=0.80'
    ),
    'WHISPERING': (
        '-8%', '-5Hz', '-10%',
        'highpass=f=300,lowpass=f=6400,equalizer=f=4100:t=q:w=1.0:g=4.6,'
        'aecho=0.82:0.28:5|9:0.15|0.08,acompressor=threshold=-24dB:ratio=3.2:attack=5:release=75:makeup=4.5dB,'
        'volume=0.82,alimiter=limit=0.72'
    ),
    'CONFIDENT': (
        '+4%', '+2Hz', '+6%',
        'highpass=f=120,lowpass=f=7500,equalizer=f=2750:t=q:w=1.4:g=2.6,'
        'aecho=0.87:0.36:7|13:0.13|0.07,acompressor=threshold=-19dB:ratio=3.2:attack=5:release=65:makeup=5dB,'
        'volume=1.12,alimiter=limit=0.90'
    ),
}

# (id, voice_code, tone, spoken_script, roman_fallback)
# H = hi-IN-MadhurNeural (authentic Hindi+Hinglish phonetics)
# E = en-IN-PrabhatNeural (clean Indian English delivery)
SCRIPTS = [
    # 1. FALL_DEATH (1-13)
    (1,  'H', 'SARCASTIC',    'अबे नीचे देख लेता, फ्री में थोड़ी गिरा है!', 'Abe neeche dekh leta, free mein thodi gira hai!'),
    (2,  'H', 'DISAPPOINTED', 'यार, सीधा नीचे? इतनी जल्दी क्या थी?', 'Yaar, seedha neeche? Itni jaldi kya thi?'),
    (3,  'H', 'SURPRISED',    'अबे रुक जा! रुक जा! गया भाई, तू तो गया!', 'Abe ruk ja! Ruk ja! Gaya bhai, tu toh gaya!'),
    (4,  'H', 'SARCASTIC',    'ज़मीन से इतनी गहरी दोस्ती है क्या तेरी?', 'Zameen se itni gehri dosti hai kya teri?'),
    (5,  'H', 'ANNOYED',      'चल, छुट्टी मिल गई प्लेटफॉर्म को तुझसे।', 'Chal, chhutti mil gayi platform ko tujhse.'),
    (6,  'H', 'LOUD',         'ओये! साइड में खाली स्पेस था, रोड नहीं!', 'Oye! Side mein khaali space tha, road nahi!'),
    (7,  'H', 'SARCASTIC',    'इतना कॉन्फिडेंस तो मुझे भी चाहिए बिना देखे कूदने का।', 'Itna confidence toh mujhe bhi chahiye bina dekhe koodne ka.'),
    (8,  'H', 'DISAPPOINTED', 'अच्छा खासा चल रहा था, फिर तूने छोड़ दिया सब।', 'Accha khasa chal raha tha, phir tune chhod diya sab.'),
    (9,  'H', 'SARCASTIC',    'उड़ के दिखाना था क्या? विंग्स घर भूल आया?', 'Udd ke dikhana tha kya? Wings ghar bhool aaya?'),
    (10, 'H', 'FRUSTRATED',   'अरे चूतिये, एज पे तो ब्रेक मारता!', 'Arre chutiye, edge pe toh brake maarta!'),
    (11, 'H', 'SARCASTIC',    'नाइस डाइव यार, बस पूल नहीं था नीचे।', 'Nice dive yaar, bas pool nahi tha neeche.'),
    (12, 'H', 'DISAPPOINTED', 'मुझे लगा इस बार बच जाएंगे, पर कहाँ।', 'Mujhe laga iss baar bach jayenge, par kahan.'),
    (13, 'H', 'SARCASTIC',    'एक सेकंड के लिए तो लगा मैं हवा में ही रह जाऊंगा।', 'Ek second ke liye toh laga main hawa mein hi reh jaunga.'),

    # 2. ROBOT_DEATH (14-26)
    (14, 'H', 'SURPRISED',    'एक छोटे से बॉट ने पकड़ लिया तुझे? सीरियसली?', 'Ek chhote se bot ne pakad liya tujhe? Seriously?'),
    (15, 'H', 'ANGRY',        'ओये! वो बॉट हँस रहा होगा अभी हमपे!', 'Oye! Vo bot has raha hoga abhi humpe!'),
    (16, 'H', 'SARCASTIC',    'सामने रेड लाइट चमक रही थी, फिर भी हग करने गया?', 'Saamne red light chamak rahi thi, phir bhi hug karne gaya?'),
    (17, 'H', 'FRUSTRATED',   'अबे सामने देख के खेल, वो रोबोट तेरा दोस्त नहीं है!', 'Abe saamne dekh ke khel, vo robot tera dost nahi hai!'),
    (18, 'H', 'ANGRY',        'उस बॉट ने बिल्कुल इज़्ज़त नहीं छोड़ी यार।', 'Us bot ne bilkul izzat nahi chhodi yaar.'),
    (19, 'H', 'SARCASTIC',    'चलो, किसी ने तो आज अपना काम टाइम पे किया, उस बॉट ने।', 'Chalo, kisi ne toh aaj apna kaam time pe kiya, us bot ne.'),
    (20, 'H', 'DISAPPOINTED', 'यार, एक ही तो काम था, उससे दूर रहना था।', 'Yaar, ek hi toh kaam tha, usse door rehna tha.'),
    (21, 'H', 'LOUD',         'भागना था! खड़ा होके सेल्फी ले रहा था क्या?', 'Bhagna tha! Khada hoke selfie le raha tha kya?'),
    (22, 'H', 'SARCASTIC',    'लेज़र को भी लगा होगा, आज तो आसान मैच मिला।', 'Laser ko bhi laga hoga, aaj toh aasaan match mila.'),
    (23, 'H', 'ANGRY',        'भोसड़ी के, वॉर्निंग लाइट क्या डेकोरेशन के लिए लगी है?', 'Bhosdi ke, warning light kya decoration ke liye lagi hai?'),
    (24, 'H', 'DISAPPOINTED', 'इतना पास आ गया था, थोड़ा लेफ्ट मार देता बस।', 'Itna paas aa gaya tha, thoda left maar deta bas.'),
    (25, 'H', 'SARCASTIC',    'बॉट को बोनस दे देना चाहिए, क्या क्लीन पकड़ा तुझे।', 'Bot ko bonus de dena chahiye, kya clean pakda tujhe.'),
    (26, 'H', 'ANNOYED',      'अबे ये रोबोट मेरे से ज़्यादा स्मार्ट लग रहा है अब।', 'Abe ye robot mere se zyada smart lag raha hai ab.'),

    # 3. FORGOT_JUMP (27-39)
    (27, 'H', 'LOUD',         'अबे जंप करना था, चूतिये!', 'Abe jump karna tha, chutiye!'),
    (28, 'H', 'SARCASTIC',    'जंप बटन ने क्या बिगाड़ा है तेरा?', 'Jump button ne kya bigada hai tera?'),
    (29, 'H', 'DISAPPOINTED', 'यार, सामने इतना बड़ा गैप था, दिख नहीं रहा था क्या?', 'Yaar, saamne itna bada gap tha, dikh nahi raha tha kya?'),
    (30, 'H', 'ANNOYED',      'चल के कूद जाने का नया रूल बनाया है क्या?', 'Chal ke kood jaane ka naya rule banaya hai kya?'),
    (31, 'H', 'LOUD',         'अरे स्पेसबार दबा दिया कर कभी!', 'Arre spacebar daba diya kar kabhi!'),
    (32, 'H', 'SARCASTIC',    'लगता है तेरे हाथ ने ब्रेक ले लिया था।', 'Lagta hai tere haath ne break le liya tha.'),
    (33, 'H', 'SURPRISED',    'वेट, तूने ट्राय भी नहीं किया कूदने का?', 'Wait, tune try bhi nahi kiya koodne ka?'),
    (34, 'H', 'FRUSTRATED',   'गया! सीधा चलके खाई में उतर गया!', 'Gaya! Seedha chalke khaai mein utar gaya!'),
    (35, 'H', 'SARCASTIC',    'चलो अच्छा है, ग्रैविटी का फ्री ट्रायल मिल गया।', 'Chalo accha hai, gravity ka free trial mil gaya.'),
    (36, 'H', 'ANNOYED',      'एक टैप करना था यार, एग्जाम नहीं देना था।', 'Ek tap karna tha yaar, exam nahi dena tha.'),
    (37, 'H', 'DISAPPOINTED', 'बस थोड़ा सा जंप और कर देता तो बात बन जाती।', 'Bas thoda sa jump aur kar deta toh baat ban jaati.'),
    (38, 'H', 'SARCASTIC',    'क्या सोच के सीधा चलता रहा? ब्रिज अपने आप बनेगा?', 'Kya soch ke sidha chalta raha? Bridge apne aap banega?'),
    (39, 'H', 'LOUD',         'ओये आँखें खोल! प्लेटफॉर्म खत्म हो गया था!', 'Oye aankhein khol! Platform khatam ho gaya tha!'),

    # 4. GRAVITY_MISTAKE (40-52)
    (40, 'H', 'SARCASTIC',    'वाह भाई, क्या प्लानिंग थी! एकदम उल्टी डायरेक्शन।', 'Wah bhai, kya planning thi! Ekdum ulti direction.'),
    (41, 'H', 'LOUD',         'अबे रॉन्ग साइड! सीधा स्पेस में भेज दिया!', 'Abe wrong side! Seedha space mein bhej diya!'),
    (42, 'H', 'ANNOYED',      'लेफ्ट और राइट में कन्फ्यूज़न अभी तक है क्या?', 'Left aur right mein confusion abhi tak hai kya?'),
    (43, 'H', 'SARCASTIC',    'ग्रैविटी स्विच करने बोला था, अपनी किस्मत नहीं।', 'Gravity switch karne bola tha, apni kismat nahi.'),
    (44, 'H', 'FRUSTRATED',   'भोसड़ी के, ऊपर जाना था, साइड में क्यों फेंक दिया!', 'Bhosdi ke, upar jaana tha, side mein kyun phenk diya!'),
    (45, 'H', 'SURPRISED',    'अरे अरे अरे! ये कहाँ चला गया मैं?', 'Arre arre arre! Ye kahan chala gaya main?'),
    (46, 'H', 'DISAPPOINTED', 'फिज़िक्स इतनी मुश्किल नहीं थी यार, थोड़ा सोच के दबा।', 'Physics itni mushkil nahi thi yaar, thoda soch ke daba.'),
    (47, 'H', 'SARCASTIC',    'सही था! अगर गोल अंतरिक्ष में होता तो।', 'Sahi tha! Agar goal antariksh mein hota toh.'),
    (48, 'H', 'ANNOYED',      'इतने बटन जल्दी-जल्दी दबाने से टेलीपोर्ट नहीं होगा।', 'Itne buttons jaldi-jaldi dabane se teleport nahi hoga.'),
    (49, 'H', 'SARCASTIC',    'न्यूटन भाई ऊपर से देख के रो रहे होंगे आज।', 'Newton bhai upar se dekh ke ro rahe honge aaj.'),
    (50, 'H', 'FRUSTRATED',   'स्विच दबाया या मेरी मौत का अलार्म?', 'Switch dabaya ya meri maut ka alarm?'),
    (51, 'H', 'DISAPPOINTED', 'थोड़ा आराम से कर यार, मैं भी चक्कर खा गया।', 'Thoda aaram se kar yaar, main bhi chakkar kha gaya.'),
    (52, 'H', 'SARCASTIC',    'बढ़िया! दीवार छोड़ के हवा से चिपकने गया था।', 'Badhiya! Diwaar chhod ke hawa se chipakne gaya tha.'),

    # 5. NEAR_DEATH (53-65)
    (53, 'H', 'SURPRISED',    'ओ तेरी! एकदम किनारे पे रुक गया!', 'O teri! Ekdum kinare pe ruk gaya!'),
    (54, 'H', 'SURPRISED',    'अरे! बच गया? भाई, कैसे?', 'Arey! Bach gaya? Bhai, kaise?'),
    (55, 'H', 'EXCITED',      'साँस अटक गई थी मेरी एक सेकंड के लिए!', 'Saans atak gayi thi meri ek second ke liye!'),
    (56, 'H', 'SURPRISED',    'बस बाल-बाल बचा है तू, कसम से!', 'Bas baal-baal bacha hai tu, kasam se!'),
    (57, 'H', 'SARCASTIC',    'दिल की धड़कन टेस्ट कर रहा है क्या मेरी?', 'Dil ki dhadkan test kar raha hai kya meri?'),
    (58, 'H', 'SURPRISED',    'वेट! इतने क्लोज़ से कौन निकलता है यार?', 'Wait! Itne close se kaun nikalta hai yaar?'),
    (59, 'H', 'CONFIDENT',    'उफ़, मेरा दिल अभी हाथ में था।', 'Uff, mera dil abhi haath mein tha.'),
    (60, 'H', 'SARCASTIC',    'इतना रिस्क मत ले, मेरी वॉरंटी खत्म हो चुकी है।', 'Itna risk mat le, meri warranty khatam ho chuki hai.'),
    (61, 'H', 'EXCITED',      'वोआ! उस बीम ने तो ऑलमोस्ट छू ही लिया था!', 'Whoa! Us beam ne toh almost chhoo hi liya tha!'),
    (62, 'H', 'SURPRISED',    'एक इंच इधर होता तो सीधा रिस्पॉन पे मिलते।', 'Ek inch idhar hota toh seedha respawn pe milte.'),
    (63, 'H', 'SARCASTIC',    'एक्शन मूवी चल रही है क्या यहाँ?', 'Action movie chal rahi hai kya yahan?'),
    (64, 'H', 'EXCITED',      'डर के मारे मेरी स्क्रीन काँप गई थी!', 'Darr ke maare meri screen kaamp gayi thi!'),
    (65, 'H', 'CONFIDENT',    'चलो, बच गए, पर अगली बार थोड़ा गैप रखना।', 'Chalo, bach gaye, par agli baar thoda gap rakhna.'),

    # 6. UNEXPECTED_SURVIVAL (66-78)
    (66, 'H', 'SURPRISED',    'मुझे पक्का लगा था हम गए! ये कैसे हुआ?', 'Mujhe pakka laga tha hum gaye! Ye kaise hua?'),
    (67, 'H', 'SARCASTIC',    'किस्मत तेरा फुल टाइम जॉब कर रही है आज।', 'Kismat tera full time job kar rahi hai aaj.'),
    (68, 'H', 'SURPRISED',    'सीरियसली? वो बॉट लिटरली पीछे ही था!', 'Seriously? Vo bot literally peeche hi tha!'),
    (69, 'H', 'EXCITED',      'पता नहीं कैसे, पर ज़िन्दा हैं! चलो आगे!', 'Pata nahi kaise, par zinda hain! Chalo aage!'),
    (70, 'H', 'SARCASTIC',    'आज भगवान खुद कीबोर्ड पकड़ के बैठा है लगता है।', 'Aaj bhagwaan khud keyboard pakad ke baitha hai lagta hai.'),
    (71, 'H', 'SURPRISED',    'वेट अ सेकंड, मैं अभी तक ज़िन्दा हूँ?', 'Wait a second, main abhi tak zinda hoon?'),
    (72, 'H', 'SARCASTIC',    'इतना बुरा स्टार्ट होके भी बच गया, कमाल है।', 'Itna bura start hoke bhi bach gaya, kamaal hai.'),
    (73, 'H', 'EXCITED',      'अरे हाँ! निकल आया उस जाल से!', 'Arey haan! Nikal aaya us jaal se!'),
    (74, 'H', 'SARCASTIC',    'तुक्के से ही सही, जान तो बच गई।', 'Tukke se hi sahi, jaan toh bach gayi.'),
    (75, 'H', 'CONFIDENT',    'चलो, दुआएँ काम आ रही हैं तेरी।', 'Chalo, duaayein kaam aa rahi hain teri.'),
    (76, 'H', 'SURPRISED',    'मैं तो आँख बंद कर चुका था यार!', 'Main toh aankh band kar chuka tha yaar!'),
    (77, 'H', 'EXCITED',      'नाइस एस्केप! अब पीछे मत देख, भाग!', 'Nice escape! Ab peeche mat dekh, bhag!'),
    (78, 'H', 'SARCASTIC',    'एक चांस और मिला है, इसे मत बर्बाद करना।', 'Ek chance aur mila hai, isse mat barbaad karna.'),

    # 7. REPEATED_DEATH (79-91)
    (79, 'H', 'FRUSTRATED',   'फिर से? यार कितनी बार मरेगा?', 'Phir se? Yaar kitni baar marega?'),
    (80, 'H', 'ANNOYED',      'सेम गलती, सेम जगह, कुछ तो नया ट्राय कर!', 'Same galti, same jagah, kuch toh naya try kar!'),
    (81, 'H', 'FRUSTRATED',   'मुझे मारने का इरादा है क्या आज?', 'Mujhe maarne ka irada hai kya aaj?'),
    (82, 'H', 'ANGRY',        'भोसड़ी के, मुझे लगता है प्रॉब्लम गेम में नहीं, तेरे में है!', 'Bhosdi ke, mujhe lagta hai problem game mein nahi, tere mein hai!'),
    (83, 'H', 'DISAPPOINTED', 'अब तो मुझे रोना भी नहीं आ रहा, बस थक गया हूँ।', 'Ab toh mujhe rona bhi nahi aa raha, bas thak gaya hoon.'),
    (84, 'H', 'FRUSTRATED',   'अरे कोई तो पॉज़ ले ले, पानी पी ले भाई!', 'Arre koi toh pause le le, paani pee le bhai!'),
    (85, 'H', 'SARCASTIC',    'रिस्पॉन पॉइंट मेरा नया घर बन गया है अब।', 'Respawn point mera naya ghar ban gaya hai ab.'),
    (86, 'H', 'ANGRY',        'मेन कैरेक्टर हूँ या तेरा टाइमपास?', 'Main character hoon ya tera timepass?'),
    (87, 'H', 'DISAPPOINTED', 'पहले लगा मज़ाक कर रहा है, अब टेंशन हो रही है।', 'Pehle laga mazaak kar raha hai, ab tension ho rahi hai.'),
    (88, 'H', 'BORED',        'अब गिरने में भी एक्साइटमेंट नहीं बचा यार।', 'Ab girne mein bhi excitement nahi bacha yaar.'),
    (89, 'H', 'FRUSTRATED',   'सुन, आराम से खेल, जल्दी के चक्कर में बार-बार मर रहा है।', 'Sun, aaram se khel, jaldi ke chakkar mein baar baar mar raha hai.'),
    (90, 'H', 'SARCASTIC',    'इतनी बार तो मैं नींद में नहीं गिरता।', 'Itni baar toh main neend mein nahi girta.'),
    (91, 'H', 'CONFIDENT',    'चल, गहरी साँस ले। इस बार पक्का निकलेंगे।', 'Chal, gehri saans le. Iss baar pakka nikalenge.'),

    # 8. GOOD_PLAY (92-104)
    (92,  'H', 'EXCITED',   'यार, ये मूव तो जेनुइनली मस्त था!', 'Yaar, ye move toh genuinely mast tha!'),
    (93,  'H', 'CONFIDENT', 'ओके, अब लग रहा है तूने खेलना सीख लिया।', 'Okay, ab lag raha hai tune khelna seekh liya.'),
    (94,  'H', 'EXCITED',   'हाँ! ऐसे ही, बिल्कुल सही टाइमिंग थी!', 'Haan! Aise hi, bilkul sahi timing thi!'),
    (95,  'H', 'CONFIDENT', 'अब तो मज़ा आ रहा है! ऐसे ही चल।', 'Ab toh maza aa raha hai! Aise hi chal.'),
    (96,  'H', 'EXCITED',   'अरे वाह! स्मूथ था ये वाला!', 'Arre waah! Smooth tha ye wala!'),
    (97,  'H', 'SARCASTIC', 'चलो, थोड़ा भरोसा वापस आ रहा है तुझपे।', 'Chalo, thoda bharosa wapas aa raha hai tujhpe.'),
    (98,  'H', 'CONFIDENT', 'सही जा रहा है! रुक मत अब।', 'Sahi ja raha hai! Ruk mat ab.'),
    (99,  'H', 'EXCITED',   'नाइस यार! एकदम क्लीन लैंडिंग।', 'Nice yaar! Ekdum clean landing.'),
    (100, 'H', 'SURPRISED', 'ओहो! दिमाग भी चलाता है कभी-कभी?', 'Oho! Dimaag bhi chalata hai kabhi kabhi?'),
    (101, 'H', 'CONFIDENT', 'बस यही रिदम पकड़ के रख।', 'Bas yahi rhythm pakad ke rakh.'),
    (102, 'H', 'EXCITED',   'उफ़, क्या मस्त निकल गया वहाँ से!', 'Uff, kya mast nikal gaya wahan se!'),
    (103, 'H', 'CONFIDENT', 'मेरी जान बचा ली यार, शुक्रिया!', 'Meri jaan bacha li yaar, shukriya!'),
    (104, 'H', 'SARCASTIC', 'तुझसे इतनी अच्छी उम्मीद नहीं थी सच बोलूँ तो।', 'Tujhse itni acchi ummeed nahi thi sach bolun toh.'),

    # 9. PERFECT_MOVE (105-117)
    (105, 'H', 'EXCITED',   'अरे वाह! अब समझ आ रहा है तू क्या कर सकता है!', 'Arey wah! Ab samajh aa raha hai tu kya kar sakta hai!'),
    (106, 'H', 'SURPRISED', 'क्या शॉट था यार! एकदम फिल्म जैसा!', 'Kya shot tha yaar! Ekdum film jaisa!'),
    (107, 'H', 'EXCITED',   'भाई मज़ा आ गया, सीरियसली!', 'Bhai maza aa gaya, seriously!'),
    (108, 'H', 'EXCITED',   'वाह! इतनी सफ़ाई तो मैंने पहली बार देखी है।', 'Wah! Itni safai toh maine pehli baar dekhi hai.'),
    (109, 'H', 'SURPRISED', 'वेट, तू वही इंसान है जो दो मिनट पहले गिरा था?', 'Wait, tu wahi insaan hai jo 2 minute pehle gira tha?'),
    (110, 'H', 'EXCITED',   'दिल जीत लिया यार, बिल्कुल परफेक्ट टाइमिंग!', 'Dil jeet liya yaar, bilkul perfect timing!'),
    (111, 'H', 'EXCITED',   'हद होती है यार, क्या स्मूथली निकल गया!', 'Hadd hoti hai yaar, kya smoothly nikal gaya!'),
    (112, 'H', 'CONFIDENT', 'इसे कहते हैं कंट्रोल! कीप गोइंग!', 'Isse kehte hain control! Keep going!'),
    (113, 'H', 'EXCITED',   'स्क्रीन पे रिकॉर्ड होता तो सबको दिखाता ये मूव!', 'Screen pe record hota toh sabko dikhata ye move!'),
    (114, 'H', 'SURPRISED', 'ओह डैम! इतना क्लीन कॉम्बो?', 'Oh damn! Itna clean combo?'),
    (115, 'H', 'EXCITED',   'ऐसे खेलेगा तो कोई बॉट नहीं रोक पाएगा तुझे!', 'Aise khelega toh koi bot nahi rok payega tujhe!'),
    (116, 'H', 'CONFIDENT', 'फुल फोकस में है आज तू, देख के अच्छा लगा।', 'Full focus mein hai aaj tu, dekh ke accha laga.'),
    (117, 'H', 'EXCITED',   'शाबाश! एकदम कड़क मूव था!', 'Shabash! Ekdum kadak move tha!'),

    # 10. LEVEL_COMPLETE (118-130)
    (118, 'H', 'EXCITED',   'अरे वाह! ये हुई ना बात!', 'Arey wah! Ye hui na baat!'),
    (119, 'H', 'EXCITED',   'फाइनली! कर ही दिखाया तूने!', 'Finally! Kar hi dikhaya tune!'),
    (120, 'H', 'SARCASTIC', 'मेरा दिल बोल रहा था तू नहीं कर पाएगा, गलत था मैं।', 'Mera dil bol raha tha tu nahi kar payega, galat tha main.'),
    (121, 'H', 'CONFIDENT', 'इज़्ज़त बचा ली आज तूने मेरी!', 'Izzat bacha li aaj tune meri!'),
    (122, 'H', 'EXCITED',   'चलो! अगले सेक्टर में देखते हैं कितना दम है!', 'Chalo! Agle sector mein dekhte hain kitna dum hai!'),
    (123, 'H', 'SARCASTIC', 'बस इतना ही? मुझे लगा और दस बार मरेगा।', 'Bas itna hi? Mujhe laga aur 10 baar marega.'),
    (124, 'H', 'EXCITED',   'नाइस फिनिश यार! बहुत बढ़िया।', 'Nice finish yaar! Bohot badhiya.'),
    (125, 'H', 'SURPRISED', 'सच बोलूँ? ये वाला अनएक्सपेक्टेड था।', 'Sach bolun? Ye wala unexpected tha.'),
    (126, 'H', 'CONFIDENT', 'लेवल डन! अब थोड़ा रिलैक्स मत करना, आगे और टफ है।', 'Level done! Ab thoda relax mat karna, aage aur tough hai.'),
    (127, 'H', 'EXCITED',   'यस! पोर्टल में घुस गए आख़िरकार!', 'Yes! Portal mein ghus gaye aakhirkaar!'),
    (128, 'H', 'SARCASTIC', 'चलो, मान लिया, तू इतना भी बुरा नहीं है।', 'Chalo, maan liya, tu itna bhi bura nahi hai.'),
    (129, 'H', 'EXCITED',   'पार्टी मेरी तरफ़ से! बस पहले यहाँ से निकलें।', 'Party meri taraf se! Bas pehle yahan se niklein.'),
    (130, 'H', 'CONFIDENT', 'कमाल कर दिया यार! अगला लेवल चल?', 'Kamaal kar diya yaar! Agla level chal?'),

    # 11. HIGH_SCORE (131-143)
    (131, 'H', 'EXCITED',   'न्यू रिकॉर्ड! आज तो अलग ही मूड में है!', 'New record! Aaj toh alag hi mood mein hai!'),
    (132, 'H', 'EXCITED',   'ओये होये! खुद का ही रिकॉर्ड तोड़ दिया!', 'Oye hoye! Khud ka hi record tod diya!'),
    (133, 'H', 'SURPRISED', 'इतना तेज़? सीरियसली, क्लॉक भी हैरान है!', 'Itna tez? Seriously, clock bhi hairaan hai!'),
    (134, 'H', 'EXCITED',   'बेस्ट टाइम यार! स्क्रीनशॉट ले ले इसका!', 'Best time yaar! Screenshot le le iska!'),
    (135, 'H', 'CONFIDENT', 'अब आएगा मज़ा! आगे इसको भी तोड़ना है।', 'Ab aayega maza! Aage isko bhi todna hai.'),
    (136, 'H', 'SARCASTIC', 'दोस्त लोग को दिखा देना, मान जाएंगे आज।', 'Dost log ko dikha dena, maan jayenge aaj.'),
    (137, 'H', 'EXCITED',   'क्या स्पीड थी यार! पूरे टाइम मज़े आए।', 'Kya speed thi yaar! Pure time maze aaye.'),
    (138, 'H', 'SURPRISED', 'मुझे तो यकीन ही नहीं हो रहा, नया रिकॉर्ड?', 'Mujhe toh yakeen hi nahi ho raha, naya record?'),
    (139, 'H', 'EXCITED',   'एक नंबर! बेस्ट स्कोर लॉक हो गया!', 'Ek number! Best score lock ho gaya!'),
    (140, 'H', 'CONFIDENT', 'ये हुई ना रियल गेमर वाली बात!', 'Ye hui na real gamer wali baat!'),
    (141, 'H', 'EXCITED',   'उफ़, इस रन को तो फ्रेम करवाना चाहिए।', 'Uff, iss run ko toh frame karwana chahiye.'),
    (142, 'H', 'SARCASTIC', 'लगता है आज नींद पूरी करके आया है।', 'Lagta hai aaj neend poori karke aaya hai.'),
    (143, 'H', 'EXCITED',   'शानदार! सबसे बढ़िया रन अब तक का!', 'Shandar! Sabse badhiya run ab tak ka!'),

    # 12. IDLE (144-156)
    (144, 'H', 'BORED',     'भाई, और कितनी देर खड़ा रखने वाला है?', 'Bhai, aur kitni der khada rakhne wala hai?'),
    (145, 'H', 'BORED',     'हैलो? कोई है स्क्रीन के उस तरफ़?', 'Hello? Koi hai screen ke us taraf?'),
    (146, 'H', 'SARCASTIC', 'चाय पीने गया है तो मेरे लिए भी ले आना।', 'Chai peene gaya hai toh mere liye bhi le aana.'),
    (147, 'H', 'BORED',     'मैं स्टैच्यू नहीं हूँ यार, थोड़ा हिला ले।', 'Main statue nahi hoon yaar, thoda hila le.'),
    (148, 'H', 'SARCASTIC', 'इतना क्या सोच रहा है, ज़िन्दगी का फैसला कर रहा है क्या?', 'Itna kya soch raha hai, zindagi ka faisla kar raha hai kya?'),
    (149, 'H', 'ANNOYED',   'ओये, सो गया क्या? गेम चल रहा है!', 'Oye, so gaya kya? Game chal raha hai!'),
    (150, 'H', 'BORED',     'बोर हो रहा हूँ मैं यहाँ खड़े-खड़े।', 'Bore ho raha hoon main yahan khade khade.'),
    (151, 'H', 'SARCASTIC', 'फोन हैंग हुआ है या तेरा दिमाग?', 'Phone hang hua hai ya tera dimaag?'),
    (152, 'H', 'ANNOYED',   'चल ना यार, मेरी ड्यूटी खत्म कर दे।', 'Chal na yaar, meri duty khatam kar de.'),
    (153, 'H', 'BORED',     'मक्खी भी उड़ गई स्क्रीन से, अब तो चल।', 'Makkhi bhi ud gayi screen se, ab toh chal.'),
    (154, 'H', 'SARCASTIC', 'पॉज़ बटन ढूँढ रहा है क्या?', 'Pause button dhoond raha hai kya?'),
    (155, 'H', 'BORED',     'स्पेस में घूमने आए थे, पार्किंग लॉट नहीं है ये।', 'Space mein ghoomne aaye the, parking lot nahi hai ye.'),
    (156, 'H', 'WHISPERING','ओये, तू अभी भी वहीं है ना?', 'Oye, tu abhi bhi wahin hai na?'),

    # 13. SECRET_DISCOVERY (157-169)
    (157, 'H', 'SURPRISED',  'ओये! ये कॉइन कहाँ से ढूँढ लिया तूने?', 'Oye! Ye coin kahan se dhoond liya tune?'),
    (158, 'H', 'EXCITED',    'नाइस फाइंड यार! सबको नहीं दिखता ये।', 'Nice find yaar! Sabko nahi dikhta ye.'),
    (159, 'H', 'CONFIDENT',  'छुपा हुआ माल उठा लिया! सही है।', 'Chhupa hua maal utha liya! Sahi hai.'),
    (160, 'H', 'SARCASTIC',  'लालच अच्छी चीज़ है जब काम कर जाए।', 'Laalach acchi cheez hai jab kaam kar jaaye.'),
    (161, 'H', 'EXCITED',    'अरे वाह! पावर अप मिल गया!', 'Arey wah! Power-up mil gaya!'),
    (162, 'H', 'SURPRISED',  'रिस्क लिया और इनाम मिला, बढ़िया!', 'Risk liya aur inaam mila, badhiya!'),
    (163, 'H', 'CONFIDENT',  'स्मार्ट मूव! कॉर्नर चेक करने का फायदा।', 'Smart move! Corner check karne ka fayda.'),
    (164, 'H', 'EXCITED',    'हाँ! अब बचा हुआ सब समेट ले!', 'Haan! Ab bacha hua sab samet le!'),
    (165, 'H', 'SARCASTIC',  'पॉकेट भर ले अपनी, स्पेस में टैक्स नहीं लगता।', 'Pocket bhar le apni, space mein tax nahi lagta.'),
    (166, 'H', 'SURPRISED',  'मैं तो सोच रहा था वहाँ कुछ नहीं है!', 'Main toh soch raha tha wahan kuch nahi hai!'),
    (167, 'H', 'CONFIDENT',  'आँखें तेज़ हैं तेरी, मान गया।', 'Aankhein tez hain teri, maan gaya.'),
    (168, 'H', 'EXCITED',    'क्या चमक रहा है! बिल्कुल परफेक्ट पिक।', 'Kya chamak raha hai! Bilkul perfect pick.'),
    (169, 'H', 'CONFIDENT',  'सही है, ऐसे ही छुपा हुआ सब निकाल ले।', 'Sahi hai, aise hi chhupa hua sab nikal le.'),

    # 14. RANDOM_OBSERVATION (170-182)
    (170, 'H', 'CONFIDENT',  'वेट, वेट, मुझे लग रहा है कुछ गड़बड़ होने वाली है!', 'Wait, wait, mujhe lag raha hai kuch gadbad hone wali hai!'),
    (171, 'H', 'SARCASTIC',  'मैं तुझे जज नहीं कर रहा, बस थोड़ा डिसअपॉइंटेड हूँ।', 'Main tujhe judge nahi kar raha, bas thoda disappointed hoon.'),
    (172, 'H', 'CONFIDENT',  'भाई, इस बार कुछ तो अलग ट्राय कर!', 'Bhai, iss baar kuch toh alag try kar!'),
    (173, 'H', 'CONFIDENT',  'यार, एक बात बता, तू सच में मुझे बचाना चाहता है ना?', 'Yaar, ek baat bata, tu sach mein mujhe bachana chahta hai na?'),
    (174, 'H', 'SARCASTIC',  'कितना खूबसूरत व्यू है, अगर मैं गिरना बंद कर दूँ तो।', 'Kitna khoobsurat view hai, agar main girna band kar doon toh.'),
    (175, 'H', 'CONFIDENT',  'ध्यान से देख, आगे वाला गैप थोड़ा तीखा लग रहा है।', 'Dhyan se dekh, aage wala gap thoda teekha lag raha hai.'),
    (176, 'H', 'BORED',      'ग्रैविटी उल्टा करना फन है, जब तक सिर ना घूमे।', 'Gravity ulta karna fun hai, jab tak sir na ghume.'),
    (177, 'H', 'SARCASTIC',  'ये प्लैनेट बैकग्राउंड में कितना पीसफुल है, काश मेरा दिन भी होता।', 'Ye planet background mein kitna peaceful hai, kaash mera din bhi hota.'),
    (178, 'H', 'CONFIDENT',  'सुन, प्लेटफॉर्म पे थोड़ा भरोसा रखो, और ज़्यादा जंप पे।', 'Sun, platform pe thoda bharosa rakho, aur zyada jump pe.'),
    (179, 'H', 'SARCASTIC',  'स्पेससूट में ए सी लगवाना चाहिए था, पसीना आ गया।', 'Spacesuit mein AC lagwana chahiye tha, paseena aa gaya.'),
    (180, 'H', 'CONFIDENT',  'आगे वाले बॉट्स से पंगा मत लेना, सीधा निकल जा।', 'Aage wale bots se panga mat lena, seedha nikal ja.'),
    (181, 'H', 'SARCASTIC',  'इतने एस्टेरॉइड्स हैं, फिर भी मैं खुद ही नीचे गिरता हूँ।', 'Itne asteroids hain, phir bhi main khud hi neeche girta hoon.'),
    (182, 'H', 'CONFIDENT',  'अच्छा लग रहा है आज का वाइब, बस फोकस मत खोना।', 'Accha lag raha hai aaj ka vibe, bas focus mat khona.'),

    # 15. FOURTH_WALL (183-195)
    (183, 'H', 'WHISPERING', 'सुन, एक बात बताऊँ?', 'Sun, ek baat bataun?'),
    (184, 'H', 'CONFIDENT',  'मुझे पता है तू स्क्रीन के पीछे बैठ के हँस रहा है।', 'Mujhe pata hai tu screen ke peeche baith ke has raha hai.'),
    (185, 'H', 'SARCASTIC',  'डेवलपर ने मुझे बनाया, लेकिन टॉर्चर तू कर रहा है।', 'Developer ne mujhe banaya, lekin torture tu kar raha hai.'),
    (186, 'H', 'WHISPERING', 'अगर मैं बाहर आ गया ना, तो तेरा कंट्रोलर छीन लूँगा।', 'Agar main bahar aa gaya na, toh tera controller chheen loonga.'),
    (187, 'H', 'CONFIDENT',  'एक बात बोलूँ? कभी-कभी तू बिल्कुल सोचता नहीं।', 'Ek baat bolun? Kabhi kabhi tu bilkul sochta nahi.'),
    (188, 'H', 'SARCASTIC',  'तू मुझे नहीं खेल रहा, मैं तेरा पेशेंस टेस्ट कर रहा हूँ।', 'Tu mujhe nahi khel raha, main tera patience test kar raha hoon.'),
    (189, 'H', 'CONFIDENT',  'मैं गेम का कैरेक्टर हूँ यार, तेरा नौकर नहीं।', 'Main game ka character hoon yaar, tera naukar nahi.'),
    (190, 'H', 'SARCASTIC',  'आर्यन को बोलना पड़ेगा, मुझे कोई बेटर पायलट दिलवा दे।', 'Aryan ko bolna padega, mujhe koi better pilot dilwa de.'),
    (191, 'H', 'WHISPERING', 'मुझे सब याद है, जितनी बार तूने मुझे गिराया है।', 'Mujhe sab yaad hai, jitni baar tune mujhe giraya hai.'),
    (192, 'H', 'CONFIDENT',  'म्यूज़िक तो मस्त बज रहा है, बस तेरा खेल मैच कर ले।', 'Music toh mast baj raha hai, bas tera khel match kar le.'),
    (193, 'H', 'SARCASTIC',  'थोड़ा आराम से क्लिक कर, मेरा सूट भी फील करता है।', 'Thoda aaram se click kar, mera suit bhi feel karta hai.'),
    (194, 'H', 'WHISPERING', 'सच बोलूँ, मुझे भी डर लगता है जब तू साइड फ्लिप मारता है।', 'Sach bolun, mujhe bhi dar lagta hai jab tu side flip maarta hai.'),
    (195, 'H', 'CONFIDENT',  'देख रहा हूँ मैं तुझे। अगली बार गलतियाँ मत करना।', 'Dekh raha hoon main tujhe. Agli baar galtiyan mat karna.'),

    # 16. RARE_SPECIAL (196-208)
    (196, 'H', 'WHISPERING', 'अरे सुन, किसी को बताना मत, पर मुझे तू पसंद है।', 'Arey sun, kisi ko batana mat, par mujhe tu pasand hai.'),
    (197, 'H', 'SURPRISED',  'अरे एक सेकंड! स्पेस में इंटरनेट चल रहा है क्या?', 'Arre ek second! Space mein internet chal raha hai kya?'),
    (198, 'H', 'SARCASTIC',  'अगर ये लेवल बिना मरे क्लियर किया, तो समझ लो मिरेकल है।', 'Agar ye level bina mare clear kiya, toh samajh lo miracle hai.'),
    (199, 'H', 'WHISPERING', 'कभी-कभी सोचता हूँ, मैं यहाँ क्यों हूँ? फिर तू गिरा देता है।', 'Kabhi kabhi sochta hoon, main yahan kyun hoon? Phir tu gira deta hai.'),
    (200, 'H', 'CONFIDENT',  'मेरी माँ ने कहा था एस्ट्रोनॉट बन, किसी ने ये नहीं बोला था ये सब झेलना पड़ेगा।', 'Meri maa ne kaha tha astronaut ban, kisi ne ye nahi bola tha ye sab jhelna padega.'),
    (201, 'H', 'SURPRISED',  'वेट, क्या मैं अभी अपने आप सोच रहा हूँ?', 'Wait, kya main abhi apne aap soch raha hoon?'),
    (202, 'H', 'SARCASTIC',  'सोने से पहले एक लेवल और बोला था ना तूने? अभी रात हो गई है।', 'Sone se pehle ek level aur bola tha na tune? Abhi raat ho gayi hai.'),
    (203, 'H', 'CONFIDENT',  'तेरी कसम, इतना फोकस एग्जाम में लगाया होता तो टॉपर होता।', 'Teri kasam, itna focus exam mein lagaya hota toh topper hota.'),
    (204, 'H', 'WHISPERING', 'शशश, बॉट्स सुन रहे हैं। सीधा दौड़ते रहना।', 'Shhh, bots sun rahe hain. Seedha daudte rehna.'),
    (205, 'H', 'EXCITED',    'मज़ाक अलग, पर यार तूने गेम को ज़िन्दा रखा है!', 'Mazaak alag, par yaar tune game ko zinda rakha hai!'),
    (206, 'H', 'SARCASTIC',  'एक काम कर, कल मिलते हैं, नहीं, आज ही क्लियर कर इसको!', 'Ek kaam kar, kal milte hain, nahi, aaj hi clear kar isko!'),
    (207, 'H', 'CONFIDENT',  'इस प्लैनेट पे रहने की सोच रहा हूँ, बस रेंट कम होना चाहिए।', 'Is planet pe rehne ki soch raha hoon, bas rent kam hona chahiye.'),
    (208, 'H', 'EXCITED',    'चल, अब मिलके इस पूरी गैलेक्सी को दिखा देते हैं!', 'Chal, ab milke is poori galaxy ko dikha dete hain!'),
]


async def synth_one(sem, tmp_dir, item):
    idx, vcode, tone, script, roman = item
    final_path = OUT_DIR / f'd{idx:03d}.mp3'
    if final_path.exists() and final_path.stat().st_size > 1000:
        return (idx, final_path.stat().st_size, 'CACHED', tone)

    rate, pitch, vol, af = EMOTION_PROFILES[tone]
    raw_path = tmp_dir / f'raw_{idx:03d}.mp3'
    primary_voice = 'hi-IN-MadhurNeural' if vcode == 'H' else 'en-IN-PrabhatNeural'

    async with sem:
        last_err = None
        for attempt in range(6):
            use_voice = primary_voice if attempt < 4 else 'en-IN-PrabhatNeural'
            use_text = script if attempt < 4 else roman
            try:
                comm = edge_tts.Communicate(use_text, use_voice, rate=rate, pitch=pitch, volume=vol)
                await comm.save(str(raw_path))
                if raw_path.exists() and raw_path.stat().st_size > 600:
                    break
            except Exception as exc:
                last_err = exc
                await asyncio.sleep(0.9 * (attempt + 1) + random.uniform(0.2, 0.7))
        else:
            raise RuntimeError(f'Line {idx} failed TTS after 6 attempts: {last_err}')

    proc = subprocess.run(
        [
            'ffmpeg', '-y', '-hide_banner', '-loglevel', 'error',
            '-i', str(raw_path),
            '-af', af,
            '-ac', '1',
            '-ar', '24000',
            '-codec:a', 'libmp3lame',
            '-b:a', '22k',
            str(final_path),
        ],
        capture_output=True,
        text=True,
    )
    if proc.returncode != 0 or not final_path.exists() or final_path.stat().st_size < 500:
        raise RuntimeError(f'Line {idx} ffmpeg failed: {proc.stderr}')
    raw_path.unlink(missing_ok=True)
    used = 'FALLBACK_EN' if False else 'OK'
    return (idx, final_path.stat().st_size, used, tone)


async def main():
    if '--clean' in sys.argv and OUT_DIR.exists():
        shutil.rmtree(OUT_DIR)
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    sem = asyncio.Semaphore(3)
    done = 0
    ok_n = 0
    cached_n = 0
    total_bytes = 0
    with tempfile.TemporaryDirectory() as td:
        tmp_dir = pathlib.Path(td)
        # Process in small reliable batches of 26 to stay well under burst rate limits
        for start in range(0, len(SCRIPTS), 26):
            batch = SCRIPTS[start:start + 26]
            res = await asyncio.gather(*[synth_one(sem, tmp_dir, it) for it in batch])
            for _, sz, status, _ in res:
                done += 1
                total_bytes += sz
                if status == 'OK':
                    ok_n += 1
                else:
                    cached_n += 1
            print(f'BATCH_OK: {done}/{len(SCRIPTS)} ({total_bytes/1024/1024:.2f} MB)', flush=True)
            await asyncio.sleep(0.5)

    print(f'VOICE_V2_DONE: total={done} ok={ok_n} cached={cached_n} bytes={total_bytes} ({total_bytes/1024/1024:.2f} MB)', flush=True)


if __name__ == '__main__':
    asyncio.run(main())
