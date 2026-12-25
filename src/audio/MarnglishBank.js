/**
 * 215 Original Marnglish (Mumbai / Thane / Pune Marathi + English) Dialogues for GRAVITY SHIFT.
 * Written natively in conversational Marathi sentence structure (60–70% Marathi, 30–40% English).
 * Completely separate from Hinglish — NOT literal translations!
 * Audio clips stored offline at assets/voice/mr/m001.mp3 .. assets/voice/mr/m215.mp3.
 */

const pad3 = (n) => String(n).padStart(3, '0');
const line = (id, category, tone, text) => ({
    id,
    category,
    tone,
    text,
    file: `./assets/voice/mr/m${pad3(id)}.mp3`,
});

export const MARNGLISH_DIALOGUES = [
    // === USER-PROVIDED CORE MARNGLISH EXAMPLES (1–60) ===
    // A. Death Reactions (1–10)
    line(1,  'FALL_DEATH',      'FRUSTRATED',   'Abe bhadwya, parat padlas? Kiti vela sangu?'),
    line(2,  'FORGOT_JUMP',     'SARCASTIC',    'Bhenchod, jump button decoration sathi aahe ka?'),
    line(3,  'FALL_DEATH',      'ANGRY',        'Kay haglas re! Sagla level kharab kelas!'),
    line(4,  'FALL_DEATH',      'SURPRISED',    'Aai zhavli! Direct khali gelas!'),
    line(5,  'FALL_DEATH',      'ANNOYED',      'Lavdya, thoda tari laksh de!'),
    line(6,  'GRAVITY_MISTAKE', 'SARCASTIC',    'Bhau, gravity tuzya personal dushman aahe ka?'),
    line(7,  'FORGOT_JUMP',     'LOUD',         'Arey chutya, ground samor hoti!'),
    line(8,  'FALL_DEATH',      'SARCASTIC',    'Kay re, landing karaychi hoti, suicide nahi!'),
    line(9,  'REPEATED_DEATH',  'DISAPPOINTED', 'BSDK, parat respawn karava lagnaar!'),
    line(10, 'NEAR_DEATH',      'SURPRISED',    'Majhi tar gaandach phatli!'),

    // B. Stupid Decisions (11–20)
    line(11, 'GRAVITY_MISTAKE', 'ANGRY',        'Abe bhadwya, gravity ulati karaychi hoti!'),
    line(12, 'GRAVITY_MISTAKE', 'SARCASTIC',    'Tuzya dokyat CPU aahe ki fakt kachra?'),
    line(13, 'GRAVITY_MISTAKE', 'SURPRISED',    'What the fuck re? He kay karun thevlay?'),
    line(14, 'GRAVITY_MISTAKE', 'ANNOYED',      'BSDK, ekda instructions vach na!'),
    line(15, 'FALL_DEATH',      'FRUSTRATED',   'Kay bhikar decision hota ha!'),
    line(16, 'FORGOT_JUMP',     'ANNOYED',      'Kay re, doka vapraycha hota!'),
    line(17, 'GRAVITY_MISTAKE', 'LOUD',         'Bhenchod, wrong switch dablas!'),
    line(18, 'SECRET_DISCOVERY','SARCASTIC',    'Arey lavdya, shortcut samor hota!'),
    line(19, 'FORGOT_JUMP',     'SARCASTIC',    'Aaj kay doka band thevlay ka?'),
    line(20, 'GRAVITY_MISTAKE', 'FRUSTRATED',   'Kay chutyapana chalu aahe?'),

    // C. Repeated Deaths (21–30)
    line(21, 'REPEATED_DEATH',  'SARCASTIC',    'Bhau, tu game kheltoy ki death record banavtoy?'),
    line(22, 'REPEATED_DEATH',  'ANGRY',        'Abe zhavadya, same mistake kiti vela?'),
    line(23, 'REPEATED_DEATH',  'FRUSTRATED',   'Majha patience sampalay re ata!'),
    line(24, 'REPEATED_DEATH',  'SARCASTIC',    'Tu marat raha, mi commentary karat basto!'),
    line(25, 'REPEATED_DEATH',  'DISAPPOINTED', 'Bhenchod, mala pan break pahije!'),
    line(26, 'REPEATED_DEATH',  'SARCASTIC',    'Kay re, checkpoint cha rent bharaycha aahe ka?'),
    line(27, 'REPEATED_DEATH',  'BORED',        'Parat dead? Ata surprise pan vatat nahi!'),
    line(28, 'REPEATED_DEATH',  'FRUSTRATED',   'Tujhyasobat khelna hi punishment aahe!'),
    line(29, 'REPEATED_DEATH',  'ANNOYED',      'Ekda tari survive karun dakhav!'),
    line(30, 'REPEATED_DEATH',  'SARCASTIC',    'Mi character aahe ki death certificate machine?'),

    // D. Good Gameplay (31–40)
    line(31, 'GOOD_PLAY',       'EXCITED',      'Arey bhadwya, aaj tar kharach bhaari kelas!'),
    line(32, 'PERFECT_MOVE',    'EXCITED',      'What a move re! Ekdam perfect!'),
    line(33, 'GOOD_PLAY',       'SURPRISED',    'Aai shapath, he expected navhta!'),
    line(34, 'GOOD_PLAY',       'CONFIDENT',    'Chal, aaj tuzha thoda respect vadhla!'),
    line(35, 'GOOD_PLAY',       'EXCITED',      'Bhau, asa gameplay pahije hota!'),
    line(36, 'PERFECT_MOVE',    'EXCITED',      'Bhenchod, timing ek number hoti!'),
    line(37, 'GOOD_PLAY',       'EXCITED',      'Kay jump hota re! Mast!'),
    line(38, 'LEVEL_COMPLETE',  'SARCASTIC',    'Arey waah, finally doka chalavlas!'),
    line(39, 'GOOD_PLAY',       'CONFIDENT',    'Aaj tar tu impress kelas!'),
    line(40, 'LEVEL_COMPLETE',  'SARCASTIC',    'Asa khelalas tar mi gaali dena band karen. Maybe.'),

    // E. Random Conversations (41–50)
    line(41, 'RANDOM_OBSERVATION', 'SARCASTIC', 'Bhau, ek question aahe... tu kharach normal ahes na?'),
    line(42, 'RANDOM_OBSERVATION', 'DISAPPOINTED','Mala vatatay developer ne mala wrong player sobat assign kelay.'),
    line(43, 'RANDOM_OBSERVATION', 'ANNOYED',   'Aaj mood changla hota, pan tu parat suru kelas.'),
    line(44, 'RANDOM_OBSERVATION', 'FRUSTRATED','Ekda tari mala shant basu de re!'),
    line(45, 'RANDOM_OBSERVATION', 'SARCASTIC', 'Bhau, tu game save karto ki fakt majha BP vadhavto?'),
    line(46, 'RANDOM_OBSERVATION', 'CONFIDENT', 'Mala vatatay aapan doghe pan therapy la jayla pahije.'),
    line(47, 'RANDOM_OBSERVATION', 'BORED',     'Kay re, aaj kahi tari changla honar aahe ka?'),
    line(48, 'RANDOM_OBSERVATION', 'ANNOYED',   'Mi itka boltoy, tu aiktoy pan ahes ka?'),
    line(49, 'RANDOM_OBSERVATION', 'CONFIDENT', 'Bhau, game samplyavar chai pilayla jauya.'),
    line(50, 'RANDOM_OBSERVATION', 'SARCASTIC', 'Developer la ekda bhetaycha aahe mala. Khup bolaycha aahe!'),

    // F. Fourth-Wall Breaking (51–60)
    line(51, 'FOURTH_WALL',     'SARCASTIC',    'Developer la sang, mala dusra player de!'),
    line(52, 'FOURTH_WALL',     'ANNOYED',      'Mi game madhla character aahe, tuzha naukar nahi!'),
    line(53, 'FOURTH_WALL',     'DISAPPOINTED', 'Majha ayushya kharab kelas re!'),
    line(54, 'FOURTH_WALL',     'SARCASTIC',    'Mala pan salary pahije ata!'),
    line(55, 'FOURTH_WALL',     'WHISPERING',   'Ek divas mi ya game madhun palun jaanar!'),
    line(56, 'FOURTH_WALL',     'SARCASTIC',    'Bhau, tuzha gameplay baghun developer pan resign karel!'),
    line(57, 'FOURTH_WALL',     'ANNOYED',      'BSDK, mala pan save point de!'),
    line(58, 'FOURTH_WALL',     'FRUSTRATED',   'Tu mala control kartoy ki torture?'),
    line(59, 'FOURTH_WALL',     'SARCASTIC',    'Game over zala ki mala pan sutti milte ka?'),
    line(60, 'FOURTH_WALL',     'SARCASTIC',    'Arey, audience pan hasat asel tuzyavar!'),

    // === 155 ADDITIONAL ORIGINAL MARNGLISH DIALOGUES ACROSS ALL 16 CATEGORIES (61–215) ===
    // FALL_DEATH (61–70)
    line(61, 'FALL_DEATH',      'SURPRISED',    'Arey thaamb! Thaamb! Gela re baba!'),
    line(62, 'FALL_DEATH',      'SARCASTIC',    'Khali kay khajana sapadla hota ka tula?'),
    line(63, 'FALL_DEATH',      'DISAPPOINTED', 'Chaan challa hota re... kashala khali udila?'),
    line(64, 'FALL_DEATH',      'LOUD',         'Gadhava! Edge disla nahi ka tula?'),
    line(65, 'FALL_DEATH',      'SARCASTIC',    'Bawlat sarkha direct khaali? Mast plan hota.'),
    line(66, 'FALL_DEATH',      'ANGRY',        'Arey yedzhavya, samor space hota, road navhta!'),
    line(67, 'FALL_DEATH',      'DISAPPOINTED', 'Vatla hota ya veles vachnar... pan kuthe!'),
    line(68, 'FALL_DEATH',      'SARCASTIC',    'Wings gheun yeycha hota ka mag?'),
    line(69, 'FALL_DEATH',      'FRUSTRATED',   'Wat lavlis re tu ya platform chi!'),
    line(70, 'FALL_DEATH',      'SARCASTIC',    'Nice dive bhau, fakt swimming pool navhta khali.'),

    // ROBOT_DEATH (71–83)
    line(71, 'ROBOT_DEATH',     'SURPRISED',    'Ek chhotya bot ne dharla tula? Kharach?'),
    line(72, 'ROBOT_DEATH',     'ANGRY',        'Bhadwya, to robot aata hasat asel aaplyavar!'),
    line(73, 'ROBOT_DEATH',     'SARCASTIC',    'Laal light chamkat hoti, tari pan bhetayla gelas ka?'),
    line(74, 'ROBOT_DEATH',     'FRUSTRATED',   'Arey samor baghun khel re, to bot tuzha mitra nahiye!'),
    line(75, 'ROBOT_DEATH',     'ANGRY',        'Yedzhavya, tyane tar jor-jorat maarun takla!'),
    line(76, 'ROBOT_DEATH',     'SARCASTIC',    'Bot pan mhanat asel, aaj ekdam easy game bhetla!'),
    line(77, 'ROBOT_DEATH',     'DISAPPOINTED', 'Ekach kaam hota bhau, tyachya pasun lamb rahaycha.'),
    line(78, 'ROBOT_DEATH',     'LOUD',         'PALAYCHA HOTA! Ubhya rahun photo kadhat hotas ka?'),
    line(79, 'ROBOT_DEATH',     'SARCASTIC',    'Laser pan kantalla asel, kiti easy target aahe ha.'),
    line(80, 'ROBOT_DEATH',     'ANGRY',        'Bhikarchot, warning beep aikli nahi ka tula?'),
    line(81, 'ROBOT_DEATH',     'DISAPPOINTED', 'Thoda side la ghetla asta tar vachlo asto.'),
    line(82, 'ROBOT_DEATH',     'SARCASTIC',    'Bot la increment dyayla pahije, kiti clean pakadla.'),
    line(83, 'ROBOT_DEATH',     'ANNOYED',      'Aata tar he machine tujhyapeksha hushar vatatay!'),

    // FORGOT_JUMP (84–93)
    line(84, 'FORGOT_JUMP',     'LOUD',         'Abe JUMP maraycha hota re chutya!'),
    line(85, 'FORGOT_JUMP',     'SARCASTIC',    'Spacebar var ragavla ahes ka? Daba na kadhi!'),
    line(86, 'FORGOT_JUMP',     'DISAPPOINTED', 'Evdha motha gap hota, disla nahi ka?'),
    line(87, 'FORGOT_JUMP',     'ANNOYED',      'Chalun khali jaycha navin trend kadhlay ka?'),
    line(88, 'FORGOT_JUMP',     'SURPRISED',    'Wait, tu jump karaycha try pan nahi kelas?'),
    line(89, 'FORGOT_JUMP',     'FRUSTRATED',   'Gela! Seedha chalat khaddhyat utarla!'),
    line(90, 'FORGOT_JUMP',     'SARCASTIC',    'Ek button dabaycha hota bhau, UPSC chi exam navhti!'),
    line(91, 'FORGOT_JUMP',     'DISAPPOINTED', 'Fakt ek chhotasa jump, ani kaam zala asta.'),
    line(92, 'FORGOT_JUMP',     'SARCASTIC',    'Bridge aapoap bananar hota ka tula vatla?'),
    line(93, 'FORGOT_JUMP',     'LOUD',         'Arey dole ughad! Platform sampla hota!'),

    // GRAVITY_MISTAKE (94–100)
    line(94, 'GRAVITY_MISTAKE', 'SARCASTIC',    'Waah bhau, ekdam ultya dishela bhejlas!'),
    line(95, 'GRAVITY_MISTAKE', 'LOUD',         'WRONG SIDE RE! Direct space madhe fekun dilas!'),
    line(96, 'GRAVITY_MISTAKE', 'ANNOYED',      'Left ani right madhe ajun confusion aahe ka?'),
    line(97, 'GRAVITY_MISTAKE', 'FRUSTRATED',   'Arey zhavadya, var jaycha hota, side la ka feklas?'),
    line(98, 'GRAVITY_MISTAKE', 'SURPRISED',    'Arey arey arey! He kuthe gheun gelas mala?'),
    line(99, 'GRAVITY_MISTAKE', 'SARCASTIC',    'Dokyacha bhosda kelas re ya switches ne!'),
    line(100,'GRAVITY_MISTAKE', 'DISAPPOINTED', 'Newton pan varun baghun radat asel tujhyavar.'),

    // NEAR_DEATH (101–112)
    line(101,'NEAR_DEATH',      'SURPRISED',    'O teri! Ekdam kadyavar thamblas!'),
    line(102,'NEAR_DEATH',      'SURPRISED',    'AREY! Vachlas?! Bhau, kasa re?'),
    line(103,'NEAR_DEATH',      'EXCITED',      'Shwas adakla hota majha ek second sathi!'),
    line(104,'NEAR_DEATH',      'SURPRISED',    'Kharach baal-baal vachlo aapan!'),
    line(105,'NEAR_DEATH',      'SARCASTIC',    'Heart attack aanaycha plan aahe ka majha?'),
    line(106,'NEAR_DEATH',      'SURPRISED',    'Evdhya close madhun kon nigto re?'),
    line(107,'NEAR_DEATH',      'CONFIDENT',    'Uff, jeev bhandyat padla re aata.'),
    line(108,'NEAR_DEATH',      'SARCASTIC',    'Evdha risk nako gheu, majhi guarantee sampli aahe.'),
    line(109,'NEAR_DEATH',      'EXCITED',      'Whoa! Tya beam ne tar almost shivlach hota!'),
    line(110,'NEAR_DEATH',      'SURPRISED',    'Ek inch ikde asta tar seedha respawn var!'),
    line(111,'NEAR_DEATH',      'SARCASTIC',    'Action picture chi shooting chalu aahe ka?'),
    line(112,'NEAR_DEATH',      'CONFIDENT',    'Chalo vachlo, pan pudhe thoda gap thev.'),

    // UNEXPECTED_SURVIVAL (113–125)
    line(113,'UNEXPECTED_SURVIVAL', 'SURPRISED','Mala pakka vatla hota sampala! He kasa zala?'),
    line(114,'UNEXPECTED_SURVIVAL', 'SARCASTIC','Nashib tujhyasathi overtime kartay aaj!'),
    line(115,'UNEXPECTED_SURVIVAL', 'SURPRISED','Seriously? To bot literally magech hota!'),
    line(116,'UNEXPECTED_SURVIVAL', 'EXCITED',  'Mahit nahi kasa, pan jivant aahot! Chal pudhe!'),
    line(117,'UNEXPECTED_SURVIVAL', 'SARCASTIC','Aaj dev swatah keyboard pakadun basla vatatay.'),
    line(118,'UNEXPECTED_SURVIVAL', 'SURPRISED','Ek second... mi ajun jivant aahe ka?'),
    line(119,'UNEXPECTED_SURVIVAL', 'SARCASTIC','Evdhi vaat lagun pan vachlas, kamaal aahe!'),
    line(120,'UNEXPECTED_SURVIVAL', 'EXCITED',  'Arey haan! Sutlas tya jaalyatun!'),
    line(121,'UNEXPECTED_SURVIVAL', 'SARCASTIC','Tukkyane ka hoina, jeev vachla!'),
    line(122,'UNEXPECTED_SURVIVAL', 'CONFIDENT','Chaan, prarthana kaamala yetayt tujhya.'),
    line(123,'UNEXPECTED_SURVIVAL', 'SURPRISED','Mi tar dole band karun ghetle hote re!'),
    line(124,'UNEXPECTED_SURVIVAL', 'EXCITED',  'Mast sutka! Aata mage baghu nakos, pal!'),
    line(125,'UNEXPECTED_SURVIVAL', 'SARCASTIC','Ajun ek chance milala, tyachi vaat nako lavu.'),

    // REPEATED_DEATH (126–128)
    line(126,'REPEATED_DEATH',  'FRUSTRATED',   'Arey kay raada ghatlay tu parat parat marun!'),
    line(127,'REPEATED_DEATH',  'DISAPPOINTED', 'Mala tar aata maraycha kontach interest nahiye.'),
    line(128,'REPEATED_DEATH',  'CONFIDENT',    'Chal, ek lamb shwas ghe. Ya veles pakka jinknar.'),

    // GOOD_PLAY (129–136)
    line(129,'GOOD_PLAY',       'EXCITED',      'Chaan re! Ekdam kadak timing hoti!'),
    line(130,'GOOD_PLAY',       'CONFIDENT',    'Okay, aata vatatay tu shiklas khelayla.'),
    line(131,'GOOD_PLAY',       'EXCITED',      'Ho! Asach, bilkul barobar!'),
    line(132,'GOOD_PLAY',       'CONFIDENT',    'Aata maja yetey re! Asach chalu thev.'),
    line(133,'GOOD_PLAY',       'SARCASTIC',    'Chalo, thoda vishwas parat alay tujhyavar.'),
    line(134,'GOOD_PLAY',       'EXCITED',      'Sahi landing bhau! Ekdam clean.'),
    line(135,'GOOD_PLAY',       'SURPRISED',    'Oho! Doka vaparto ka tu kadhi-kadhi?'),
    line(136,'GOOD_PLAY',       'CONFIDENT',    'Bas haach rhythm pakadun thev!'),

    // PERFECT_MOVE (137–147)
    line(137,'PERFECT_MOVE',    'EXCITED',      'Arey zhavadya! Kay bhaari shot hota ha!'),
    line(138,'PERFECT_MOVE',    'SURPRISED',    'Kay rada kelas re! Picture sarkha move!'),
    line(139,'PERFECT_MOVE',    'EXCITED',      'Maja aali bhau, kharach!'),
    line(140,'PERFECT_MOVE',    'EXCITED',      'Waah! Evdhi safai pahilyanda pahili tujhyakade!'),
    line(141,'PERFECT_MOVE',    'SURPRISED',    'Wait... tu toch ahes na jo don minute aadhi padla hota?'),
    line(142,'PERFECT_MOVE',    'EXCITED',      'Man jinklas re! Ekdam perfect!'),
    line(143,'PERFECT_MOVE',    'CONFIDENT',    'Yala mhantat control! Chalu thev!'),
    line(144,'PERFECT_MOVE',    'EXCITED',      'Record zala asta tar saglyanna dakhavla asta!'),
    line(145,'PERFECT_MOVE',    'SURPRISED',    'Oh damn! Evdha smooth combo?'),
    line(146,'PERFECT_MOVE',    'EXCITED',      'Asa khelalas tar ekahi bot nahi adavu shakanar!'),
    line(147,'PERFECT_MOVE',    'CONFIDENT',    'Full focus madhe aahes aaj, baghun bara vatla.'),

    // LEVEL_COMPLETE (148–158)
    line(148,'LEVEL_COMPLETE',  'EXCITED',      'Arey waah! Hi zali na baat!'),
    line(149,'LEVEL_COMPLETE',  'EXCITED',      'Finally! Parat kelaas tu!'),
    line(150,'LEVEL_COMPLETE',  'SARCASTIC',    'Mala vatla navhta hoil... chuklo mi.'),
    line(151,'LEVEL_COMPLETE',  'CONFIDENT',    'Izzat vachavlis re aaj majhi!'),
    line(152,'LEVEL_COMPLETE',  'EXCITED',      'Chal! Pudhchya sector madhe baghuya kiti dum aahe!'),
    line(153,'LEVEL_COMPLETE',  'SARCASTIC',    'Evdhach? Mala vatla ajun daha vela marashil.'),
    line(154,'LEVEL_COMPLETE',  'EXCITED',      'Bhaari finish re! Khup mast!'),
    line(155,'LEVEL_COMPLETE',  'SURPRISED',    'Kharach sangu? Ha unexpected hota.'),
    line(156,'LEVEL_COMPLETE',  'CONFIDENT',    'Level clear! Pan pudhe ajun tough aahe, laksh thev.'),
    line(157,'LEVEL_COMPLETE',  'EXCITED',      'Yes! Shevti portal madhe ghuslo aapan!'),
    line(158,'LEVEL_COMPLETE',  'CONFIDENT',    'Kamaal kelas bhau! Next level la jauya?'),

    // HIGH_SCORE (159–171)
    line(159,'HIGH_SCORE',      'EXCITED',      'New record! Aaj tar veglyach mood madhe aahes!'),
    line(160,'HIGH_SCORE',      'EXCITED',      'Oye hoye! Swatahacha record modlas!'),
    line(161,'HIGH_SCORE',      'SURPRISED',    'Evdha fast? Seriously, clock pan confuse zalay!'),
    line(162,'HIGH_SCORE',      'EXCITED',      'Best time re! Screenshot kadhun thev yacha!'),
    line(163,'HIGH_SCORE',      'CONFIDENT',    'Aata maja yeil! Pudhe ha pan modaycha aahe.'),
    line(164,'HIGH_SCORE',      'SARCASTIC',    'Mitranna dakhavun ye, vishwas basnar nahi tyanna.'),
    line(165,'HIGH_SCORE',      'EXCITED',      'Kay speed hoti bhau! Full paisa vasool!'),
    line(166,'HIGH_SCORE',      'SURPRISED',    'Mala kharach vatat nahiye... navin record?'),
    line(167,'HIGH_SCORE',      'EXCITED',      'Ek number! Best score lock zala!'),
    line(168,'HIGH_SCORE',      'CONFIDENT',    'Ha jhala na asali gamer sarkha run!'),
    line(169,'HIGH_SCORE',      'EXCITED',      'Uff, ya run chi tar photo frame karayla pahije.'),
    line(170,'HIGH_SCORE',      'SARCASTIC',    'Vatata aaj zop poorna karun alay tu.'),
    line(171,'HIGH_SCORE',      'EXCITED',      'Shandar! Aata paryantcha best run!'),

    // IDLE (172–184)
    line(172,'IDLE',            'BORED',        'Bhau... ajun kiti vel ubha thevnar aahes?'),
    line(173,'IDLE',            'BORED',        'Hello? Kon aahe ka screen chya palikade?'),
    line(174,'IDLE',            'SARCASTIC',    'Chai pyayla gelas tar majhyasathi pan aan re.'),
    line(175,'IDLE',            'BORED',        'Mi statue nahiye re, thoda halav mala.'),
    line(176,'IDLE',            'SARCASTIC',    'Evdha kay vichar kartoy, lagna karaycha aahe ka?'),
    line(177,'IDLE',            'ANNOYED',      'Oye, zoplas ka? Game chalu aahe!'),
    line(178,'IDLE',            'BORED',        'Kantalun gelo mi ithe ubha rahun.'),
    line(179,'IDLE',            'SARCASTIC',    'Phone hang zalay ka tuzha doka?'),
    line(180,'IDLE',            'ANNOYED',      'Chal na bhau, majhi shift sampav re.'),
    line(181,'IDLE',            'BORED',        'Mashi pan udun geli screen varun, aata chal.'),
    line(182,'IDLE',            'SARCASTIC',    'Pause button shodhla aahes ka?'),
    line(183,'IDLE',            'BORED',        'Space madhe firayla aalo hoto, parking nahi aahe hi.'),
    line(184,'IDLE',            'WHISPERING',   'Oye... tu ajun tithech aahes na?'),

    // SECRET_DISCOVERY (185–196)
    line(185,'SECRET_DISCOVERY','SURPRISED',    'Oye! Ha coin kuthun shodhla re?'),
    line(186,'SECRET_DISCOVERY','EXCITED',      'Mast find bhau! Saglyanna disat nahi ha.'),
    line(187,'SECRET_DISCOVERY','CONFIDENT',    'Lapavlela maal uchallas! Bhaari!'),
    line(188,'SECRET_DISCOVERY','SARCASTIC',    'Lobh changla asato jevha kaamala yeto.'),
    line(189,'SECRET_DISCOVERY','EXCITED',      'Arey waah! Power-up milala!'),
    line(190,'SECRET_DISCOVERY','SURPRISED',    'Risk ghetlas ani inaam milala, bhaari!'),
    line(191,'SECRET_DISCOVERY','CONFIDENT',    'Smart move! Kopre check karaycha fayda.'),
    line(192,'SECRET_DISCOVERY','EXCITED',      'Haan! Aata urlela sagla jamavun ghe!'),
    line(193,'SECRET_DISCOVERY','SARCASTIC',    'Khisa bharun ghe, space madhe tax nahiye.'),
    line(194,'SECRET_DISCOVERY','SURPRISED',    'Mala vatla hota tithe kahi nahiye!'),
    line(195,'SECRET_DISCOVERY','CONFIDENT',    'Dole tez aahet tuzhe, manlo tula.'),
    line(196,'SECRET_DISCOVERY','EXCITED',      'Kay chamkatay re! Ekdam perfect pick.'),

    // RANDOM_OBSERVATION (197–199)
    line(197,'RANDOM_OBSERVATION', 'CONFIDENT', 'Thamb, thamb... mala vatatay kahi tari gadhbad honar aahe!'),
    line(198,'RANDOM_OBSERVATION', 'SARCASTIC', 'Spacesuit madhe fan lavayla pahije hota, gham alay.'),
    line(199,'RANDOM_OBSERVATION', 'CONFIDENT', 'Pudhchya bots sobat panga nako gheu, seedha nikal.'),

    // FOURTH_WALL (200–202)
    line(200,'FOURTH_WALL',     'WHISPERING',   'Ek goshta sangu? Mala sagla aathavta kiti vela padlas.'),
    line(201,'FOURTH_WALL',     'CONFIDENT',    'Music tar kadak vajtay, fakt tuzha game match hou de.'),
    line(202,'FOURTH_WALL',     'WHISPERING',   'Kharach sangu... side flip marlyavar mala pan bhiti vatate.'),

    // RARE_SPECIAL (203–215)
    line(203,'RARE_SPECIAL',    'WHISPERING',   'Arey aik... konala sangu nakos, pan tu bhaari dost aahes.'),
    line(204,'RARE_SPECIAL',    'SURPRISED',    'Arey ek second! Space madhe Wi-Fi chaltay ka?'),
    line(205,'RARE_SPECIAL',    'SARCASTIC',    'Ha level na marta clear kelas tar chamatkar samaj.'),
    line(206,'RARE_SPECIAL',    'WHISPERING',   'Kadhi kadhi vicharto, mi ithe ka aahe? Mag tu khali fekto.'),
    line(207,'RARE_SPECIAL',    'CONFIDENT',    'Aaine sangitla hota motha ho, he sagla sahan karayla navhta sangitla.'),
    line(208,'RARE_SPECIAL',    'SURPRISED',    'Wait... mi swatah vichar kartoy ka aata?'),
    line(209,'RARE_SPECIAL',    'SARCASTIC',    'Zopaychya aadhi ekach level mhantla hotas na? Raat zali ata!'),
    line(210,'RARE_SPECIAL',    'CONFIDENT',    'Aai shapath, evdha focus abhyasat lavla astas tar topper astas.'),
    line(211,'RARE_SPECIAL',    'WHISPERING',   'Shhh... bots aikat aahet. Seedha palat raha.'),
    line(212,'RARE_SPECIAL',    'EXCITED',      'Mazaak sod, pan bhau tune game la jivant thevlay!'),
    line(213,'RARE_SPECIAL',    'SARCASTIC',    'Udya bhetuya... nahi, aajach clear karun ja!'),
    line(214,'RARE_SPECIAL',    'CONFIDENT',    'Ya planet var rahaycha vichar kartoy, fakt rent kami pahije.'),
    line(215,'RARE_SPECIAL',    'EXCITED',      'Chal, aata doghe milun hi poori galaxy jinkuya!'),
];

export const MARNGLISH_BY_CATEGORY = MARNGLISH_DIALOGUES.reduce((acc, item) => {
    if (!acc[item.category]) acc[item.category] = [];
    acc[item.category].push(item);
    return acc;
}, {});
