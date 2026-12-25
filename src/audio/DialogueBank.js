/**
 * Complete 100-line Indian Gen-Z Hinglish Dialogue Bank for GRAVITY SHIFT.
 * Display text preserves the exact requested personality & wording.
 * Audio clips are pre-generated locally into assets/voice/d001.mp3..d100.mp3
 * via scripts/generate_voices.py (zero runtime internet or paid APIs required).
 */

export const DIALOGUE_CATEGORIES = {
    FALL_DEATH: 'FALL_DEATH',
    ROBOT_DEATH: 'ROBOT_DEATH',
    FORGOT_JUMP: 'FORGOT_JUMP',
    GRAVITY_MISTAKE: 'GRAVITY_MISTAKE',
    GOOD_PLAY: 'GOOD_PLAY',
    TOXIC_TAUNT: 'TOXIC_TAUNT',
    REPEATED_DEATH: 'REPEATED_DEATH',
    LEVEL_COMPLETE: 'LEVEL_COMPLETE',
    IDLE: 'IDLE',
    FOURTH_WALL: 'FOURTH_WALL',
};

const pad3 = (n) => String(n).padStart(3, '0');
const line = (id, category, tone, text) => ({
    id,
    category,
    tone,
    text,
    file: `./assets/voice/d${pad3(id)}.mp3`,
});

export const DIALOGUES = [
    // CATEGORY A: DEATH BY FALLING (1–10)
    line(1,  'FALL_DEATH', 'LOUD',       'Abe chutiye, neeche dekh leta!'),
    line(2,  'FALL_DEATH', 'SARCASTIC',  'Bro really said, I believe I can fly!'),
    line(3,  'FALL_DEATH', 'SHOCKED',    'Kya kar raha hai bhai, maa kasam!'),
    line(4,  'FALL_DEATH', 'SARCASTIC',  'Oye, zameen se itna pyaar kyun hai?'),
    line(5,  'FALL_DEATH', 'SARCASTIC',  'Gand phat gayi kya jump karne mein?'),
    line(6,  'FALL_DEATH', 'SARCASTIC',  'Bhai, tu gira nahi, tune suicide kar liya!'),
    line(7,  'FALL_DEATH', 'SARCASTIC',  "Congratulations! World's fastest suicide!"),
    line(8,  'FALL_DEATH', 'ANNOYED',    'Itna confidence kis baat ka tha?'),
    line(9,  'FALL_DEATH', 'SARCASTIC',  'Ek baar aur try kar, shayad iss baar zameen hat jaaye!'),
    line(10, 'FALL_DEATH', 'SARCASTIC',  'Skill issue hai bhai, skill issue!'),

    // CATEGORY B: KILLED BY ROBOT (11–20)
    line(11, 'ROBOT_DEATH', 'SHOCKED',   'Abe ek bot se haar gaya? Seriously?'),
    line(12, 'ROBOT_DEATH', 'ANGRY',     'Bot ne teri gaand maar di!'),
    line(13, 'ROBOT_DEATH', 'ANNOYED',   'Bhai, uninstall kar de, please!'),
    line(14, 'ROBOT_DEATH', 'SARCASTIC', 'NPC se bhi nahi jeeta jaa raha?'),
    line(15, 'ROBOT_DEATH', 'ANGRY',     'Bro got cooked by a fucking robot!'),
    line(16, 'ROBOT_DEATH', 'ANGRY',     'Kya chutiya gameplay tha ye!'),
    line(17, 'ROBOT_DEATH', 'SARCASTIC', 'Bot bhi bol raha hoga, easy tha bhai!'),
    line(18, 'ROBOT_DEATH', 'SARCASTIC', 'Teri AI se bhi nahi ban rahi!'),
    line(19, 'ROBOT_DEATH', 'ANGRY',     'BSDK, saamne dekh ke toh khel!'),
    line(20, 'ROBOT_DEATH', 'SARCASTIC', 'Bhai, tu insaan hai ya tutorial NPC?'),

    // CATEGORY C: FORGOT TO JUMP (21–30)
    line(21, 'FORGOT_JUMP', 'LOUD',      'ABE JUMP KARNA THA, CHUTIYE!'),
    line(22, 'FORGOT_JUMP', 'SARCASTIC', 'Spacebar se breakup ho gaya kya?'),
    line(23, 'FORGOT_JUMP', 'LOUD',      'Gand mein haath daal ke khel raha hai?'),
    line(24, 'FORGOT_JUMP', 'ANNOYED',   'Bhai, jump button kha gaya kya?'),
    line(25, 'FORGOT_JUMP', 'SHOCKED',   'Itna bada gap tha, and bro did NOTHING!'),
    line(26, 'FORGOT_JUMP', 'LOUD',      'Lodu, aankhein khol!'),
    line(27, 'FORGOT_JUMP', 'ANNOYED',   'Jump kar deta toh kya bigad jaata?'),
    line(28, 'FORGOT_JUMP', 'FRUSTRATED','Kya hag diya bhai!'),
    line(29, 'FORGOT_JUMP', 'SARCASTIC', 'Reaction time = Internet Explorer!'),
    line(30, 'FORGOT_JUMP', 'SARCASTIC', 'Bhai, dimaag laga le thoda, free hai!'),

    // CATEGORY D: GRAVITY SWITCH MISTAKES (31–40)
    line(31, 'GRAVITY_MISTAKE', 'SARCASTIC', 'Abe gravity switch karni thi, zindagi nahi!'),
    line(32, 'GRAVITY_MISTAKE', 'LOUD',      'BSDK, wrong side hai!'),
    line(33, 'GRAVITY_MISTAKE', 'ANNOYED',   'Kya chutiya switch maara hai!'),
    line(34, 'GRAVITY_MISTAKE', 'SARCASTIC', 'Bhai, tera dimaag bhi upside down hai kya?'),
    line(35, 'GRAVITY_MISTAKE', 'ANGRY',     'Gravity ne nahi, tune apni gaand marwayi hai!'),
    line(36, 'GRAVITY_MISTAKE', 'SARCASTIC', 'Bro is fighting physics and losing!'),
    line(37, 'GRAVITY_MISTAKE', 'ANNOYED',   'Oye, itna bhi kya pagalpan hai?'),
    line(38, 'GRAVITY_MISTAKE', 'SARCASTIC', 'Switch dabaya ya apni maut ka button?'),
    line(39, 'GRAVITY_MISTAKE', 'SARCASTIC', 'Bhai, tu rehne de, gravity sambhal legi!'),
    line(40, 'GRAVITY_MISTAKE', 'SARCASTIC', 'Next time brain.exe start karke aana!'),

    // CATEGORY E: PLAYING REALLY WELL (41–50)
    line(41, 'GOOD_PLAY', 'EXCITED',     'OHH BHAI! Kya gameplay hai!'),
    line(42, 'GOOD_PLAY', 'EXCITED',     'Aaj toh tu cook kar raha hai!'),
    line(43, 'GOOD_PLAY', 'EXCITED',     'Finally, BSDK mein talent nikla!'),
    line(44, 'GOOD_PLAY', 'EXCITED',     'Bro is HIM!'),
    line(45, 'GOOD_PLAY', 'EXCITED',     'Areee OP! Ekdum OP!'),
    line(46, 'GOOD_PLAY', 'EXCITED',     'Bhai, tu toh cracked nikla!'),
    line(47, 'GOOD_PLAY', 'EXCITED',     'Ruk ja bhai, itna bhi pro mat ban!'),
    line(48, 'GOOD_PLAY', 'EXCITED',     'Holy shit! That was clean!'),
    line(49, 'GOOD_PLAY', 'EXCITED',     'Maa kasam, dil jeet liya!'),
    line(50, 'GOOD_PLAY', 'EXCITED',     'Aise hi khel, mujhe zinda rehna hai!'),

    // CATEGORY F: SAVAGE AND TOXIC TAUNTS (51–60)
    line(51, 'TOXIC_TAUNT', 'SARCASTIC', 'Tere haath mein phone hai ya gobar?'),
    line(52, 'TOXIC_TAUNT', 'ANNOYED',   'Bhai, tera gameplay dekh ke depression aa gaya!'),
    line(53, 'TOXIC_TAUNT', 'ANGRY',     'BSDK, thoda toh dimaag chala!'),
    line(54, 'TOXIC_TAUNT', 'SARCASTIC', 'Skill issue ka walking example hai tu!'),
    line(55, 'TOXIC_TAUNT', 'ANNOYED',   'Teri wajah se mera character depression mein hai!'),
    line(56, 'TOXIC_TAUNT', 'FRUSTRATED','Bhai, tu rehne de, main khud kood jaata hoon!'),
    line(57, 'TOXIC_TAUNT', 'SARCASTIC', 'NPC bhi tujhse better khel lega!'),
    line(58, 'TOXIC_TAUNT', 'ANNOYED',   'Kya bawasir gameplay hai!'),
    line(59, 'TOXIC_TAUNT', 'SARCASTIC', 'Bro is running on 2% brain battery!'),
    line(60, 'TOXIC_TAUNT', 'SARCASTIC', 'Gand mein dum hai toh bina mare level complete kar!'),

    // CATEGORY G: REPEATED DEATHS (61–70)
    line(61, 'REPEATED_DEATH', 'FRUSTRATED', 'FIR SE?! Abe kitni baar marega?'),
    line(62, 'REPEATED_DEATH', 'FRUSTRATED', 'Bhai, mujhe maarne ka contract mila hai kya?'),
    line(63, 'REPEATED_DEATH', 'ANGRY',      'Same mistake again? Kya chutiya hai!'),
    line(64, 'REPEATED_DEATH', 'FRUSTRATED', 'Main character hoon ya tera punching bag?'),
    line(65, 'REPEATED_DEATH', 'FRUSTRATED', 'BSDK, kuch toh seekh le!'),
    line(66, 'REPEATED_DEATH', 'FRUSTRATED', 'Teri wajah se meri soul uninstall ho gayi!'),
    line(67, 'REPEATED_DEATH', 'BORED',      'Ab toh mujhe marne mein bhi maza nahi aata!'),
    line(68, 'REPEATED_DEATH', 'FRUSTRATED', 'Bhai, tujhse nahi ho payega!'),
    line(69, 'REPEATED_DEATH', 'ANNOYED',    'Respawn ka misuse kar raha hai tu!'),
    line(70, 'REPEATED_DEATH', 'DIRECT',     'Developer ko bol, mujhe koi naya player chahiye!'),

    // CATEGORY H: LEVEL COMPLETION AND ACHIEVEMENTS (71–80)
    line(71, 'LEVEL_COMPLETE', 'CELEBRATORY', 'AREY WAH! BSDK ne kar dikhaya!'),
    line(72, 'LEVEL_COMPLETE', 'CELEBRATORY', "Let's fucking goooo!"),
    line(73, 'LEVEL_COMPLETE', 'CELEBRATORY', 'Bhai, aaj toh izzat bacha li!'),
    line(74, 'LEVEL_COMPLETE', 'SARCASTIC',   'Finally, ek kaam dhang se kiya!'),
    line(75, 'LEVEL_COMPLETE', 'CELEBRATORY', 'Oye hoye! Pro max ultra legend!'),
    line(76, 'LEVEL_COMPLETE', 'SHOCKED',     'Maa kasam, unexpected tha!'),
    line(77, 'LEVEL_COMPLETE', 'CELEBRATORY', 'Level clear! Ab agli mein gaand phategi!'),
    line(78, 'LEVEL_COMPLETE', 'EXCITED',     'Bro is built different!'),
    line(79, 'LEVEL_COMPLETE', 'CELEBRATORY', 'Aaj toh tu sach mein gamer lag raha hai!'),
    line(80, 'LEVEL_COMPLETE', 'SARCASTIC',   'Chal, maan liya. Tu noob nahi hai!'),

    // CATEGORY I: PLAYER IDLE (81–90)
    line(81, 'IDLE', 'BORED',     'Abe so gaya kya?'),
    line(82, 'IDLE', 'BORED',     'Hello BSDK, game chal raha hai!'),
    line(83, 'IDLE', 'SARCASTIC', 'Mujhe statue bana ke rakhega kya?'),
    line(84, 'IDLE', 'BORED',     'Bhai, chai peene gaya hai kya?'),
    line(85, 'IDLE', 'SARCASTIC', 'Itna kya soch raha hai, shaadi karni hai?'),
    line(86, 'IDLE', 'BORED',     'Oye, zinda hai ya phone hang ho gaya?'),
    line(87, 'IDLE', 'ANNOYED',   'AFK rehna band kar, lodu!'),
    line(88, 'IDLE', 'BORED',     'Bhai, main bore ho raha hoon!'),
    line(89, 'IDLE', 'ANNOYED',   'Kya bakchodi chal rahi hai?'),
    line(90, 'IDLE', 'BORED',     'Chal na bhai, meri shift khatam kar!'),

    // CATEGORY J: RARE AND FOURTH-WALL DIALOGUES (91–100)
    line(91,  'FOURTH_WALL', 'DIRECT',    'Mujhe pata hai tu screen ke peeche has raha hai, BSDK!'),
    line(92,  'FOURTH_WALL', 'DIRECT',    'Ek baat bolun? Tu thoda chutiya hai!'),
    line(93,  'FOURTH_WALL', 'DIRECT',    'Developer ne mujhe banaya, lekin torture tu kar raha hai!'),
    line(94,  'FOURTH_WALL', 'DIRECT',    'Bhai, mujhe control karna band kar, therapy chahiye!'),
    line(95,  'FOURTH_WALL', 'DIRECT',    'Agar main real hota na, tujhe thappad maar deta!'),
    line(96,  'FOURTH_WALL', 'DIRECT',    'Tu mujhe nahi khel raha, main teri patience test kar raha hoon!'),
    line(97,  'FOURTH_WALL', 'DIRECT',    'Tera gameplay dekh ke mera processor jal gaya!'),
    line(98,  'FOURTH_WALL', 'DIRECT',    'Oye, cheat toh nahi kar raha? Itna accha kaise khel liya?'),
    line(99,  'FOURTH_WALL', 'DIRECT',    'Main game ka character hoon, tera naukar nahi!'),
    line(100, 'FOURTH_WALL', 'DIRECT',    'Sun BSDK, agli baar jeet ke dikha. Main wait kar raha hoon!'),
];

export const DIALOGUES_BY_CATEGORY = DIALOGUES.reduce((acc, item) => {
    if (!acc[item.category]) acc[item.category] = [];
    acc[item.category].push(item);
    return acc;
}, {});
