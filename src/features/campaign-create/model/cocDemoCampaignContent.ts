import {
	resolveDemoCampaignLanguage,
	type DemoCampaignLocation,
	type DemoCampaignNote,
	type DemoCampaignScene,
} from "./demoCampaignContent.ts";

export interface CocDemoCampaignPerson {
	firstName: string;
	lastName: string;
	occupation: string;
	age: number;
	dex: number;
	hp: number;
	san: number;
	luck: number;
	keySkills: string;
	motivation: string;
	description: string;
	injuries: string;
	mental: string;
	spells: string;
	trait: string;
	notes: DemoCampaignNote[];
}

export interface CocDemoCampaignContent {
	campaignName: string;
	description: string;
	notes: DemoCampaignNote[];
	characters: CocDemoCampaignPerson[];
	npc: CocDemoCampaignPerson[];
	locations: DemoCampaignLocation[];
	session: {
		name: string;
		scenes: DemoCampaignScene[];
		notes: DemoCampaignNote[];
	};
	encounter: {
		name: string;
		hybridName: string;
		deepOneName: string;
		cantorName: string;
		sanityRuleTile: {
			title: string;
			entries: string[];
		};
		spellTile: {
			title: string;
			entries: string[];
		};
		noteTile: {
			title: string;
			text: string;
		};
	};
}

const mention = (name: string) => `[${name}]`;

const EN_NAMES = {
	investigator1: "Clara Vance",
	investigator2: "Dr. Arthur Hale",
	client: "Martha Holloway",
	missing: "Thomas Holloway",
	foreman: "Silas Marsh",
	pier: "Saltmarsh Pier",
	boathouse: "Blackwater Boathouse",
	faction: "Esoteric Order of the Tide",
};

const UK_NAMES = {
	investigator1: "Клара Венс",
	investigator2: "Д-р Артур Гейл",
	client: "Марта Голловей",
	missing: "Томас Голловей",
	foreman: "Сайлас Марш",
	pier: "Пірс Солтмарш",
	boathouse: "Човнова майстерня Блеквотер",
	faction: "Таємний орден Припливу",
};

function buildEnglishContent(): CocDemoCampaignContent {
	const n = EN_NAMES;
	return {
		campaignName: "Fog over Saltmarsh Pier",
		description: `A short Call of Cthulhu 7e starter mystery set in 1924. Harbor clerk ${mention(n.client)} hired ${mention(n.investigator1)} and ${mention(n.investigator2)} after her brother ${mention(n.missing)}, the lighthouse keeper, vanished during a winter fog near ${mention(n.pier)}.\n\nSalt-stained ledgers point toward ${mention(n.boathouse)} and the secretive ${mention(n.faction)}.\n\n*Click any name in square brackets to open its card. Type the same square brackets in your own notes to link them.*`,
		notes: [
			{
				title: "How to use this demo",
				text: `- Open the **Investigators**, **NPC**, and **Locations** sections to inspect ready-made CoC 7e cards.\n- Open the session below to explore scenes with clues, stakes, and a prebuilt encounter sorted automatically by DEX.\n- Press **Ctrl+K** in a text field to link an investigator, NPC, or location.\n- Press **Ctrl+B** for the bestiary, **Ctrl+D** for dice, and open the **Keeper screen** for quick rules and sanity tables.\n- You can delete this campaign at any time.`,
			},
			{
				title: "Leads & Rumors",
				text: `- Dockworkers refuse to stay at ${mention(n.pier)} after midnight since the brass bell began ringing below the tide line.\n- ${mention(n.foreman)} was seen carrying a drenched leather satchel into ${mention(n.boathouse)}.`,
			},
		],
		characters: [
			{
				firstName: "Clara",
				lastName: "Vance",
				occupation: "Private Investigator",
				age: 32,
				dex: 65,
				hp: 11,
				san: 55,
				luck: 50,
				keySkills: "Spot Hidden 65%, Psychology 60%, Stealth 55%, Handgun 50%, Locksmith 45%",
				motivation: `Uncover what happened to ${mention(n.missing)} and expose the truth behind the coastal disappearances.`,
				description: "Weathered wool trench coat, sharp grey eyes, pocket notebook filled with harbor times, and a .38 revolver kept oiled.",
				injuries: "",
				mental: "Steady so far; uneasy around deep fog.",
				spells: "",
				trait: "Methodical and stubborn. Notices small inconsistencies in alibis and manifests.",
				notes: [],
			},
			{
				firstName: "Dr. Arthur",
				lastName: "Hale",
				occupation: "Physician",
				age: 41,
				dex: 50,
				hp: 12,
				san: 60,
				luck: 45,
				keySkills: "Medicine 70%, First Aid 65%, Library Use 60%, Science (Biology) 50%, Persuade 45%",
				motivation: "Understand the strange briny fever reported by sailors brought ashore from the reef.",
				description: "Neat tweed suit beneath a dark mackintosh, spectacles fogged by sea spray, and a worn leather medical bag.",
				injuries: "",
				mental: "Composed bedside manner; skeptical of folklore.",
				spells: "",
				trait: "Calm under pressure and compassionate, though fascinated by medical anomalies.",
				notes: [],
			},
		],
		npc: [
			{
				firstName: "Martha",
				lastName: "Holloway",
				occupation: "Harbor Clerk",
				age: 54,
				dex: 45,
				hp: 10,
				san: 50,
				luck: 55,
				keySkills: "Accounting 60%, Library Use 55%, Persuade 45%",
				motivation: `Bring her brother ${mention(n.missing)} home safely before the harbor authority seals the lighthouse.`,
				description: "Ink-stained cuffs, silver hair pinned tightly, clutching a folded shipping manifest.",
				injuries: "",
				mental: "Anxious and sleepless.",
				spells: "",
				trait: "Quietly observant. Keeps duplicate copies of the cargo logs locked in her desk.",
				notes: [],
			},
			{
				firstName: "Thomas",
				lastName: "Holloway",
				occupation: "Lighthouse Keeper",
				age: 49,
				dex: 50,
				hp: 11,
				san: 38,
				luck: 40,
				keySkills: "Spot Hidden 60%, Mechanical Repair 55%, Navigate 50%",
				motivation: "Warn outsiders away from the ringing bell beneath the pilings.",
				description: "Gaunt frame, salt-burned hands, hollow stare.",
				injuries: "Bruised wrists from heavy rope.",
				mental: "Shaken by nightmares of singing beneath black water.",
				spells: "",
				trait: `Heard chanting inside ${mention(n.boathouse)} and tried to stop ${mention(n.foreman)}.`,
				notes: [],
			},
			{
				firstName: "Silas",
				lastName: "Marsh",
				occupation: "Dock Foreman",
				age: 46,
				dex: 60,
				hp: 12,
				san: 25,
				luck: 45,
				keySkills: "Occult 60%, Brawl 55%, Intimidate 55%, Stealth 50%",
				motivation: `Serve the ${mention(n.faction)} and complete the low-tide ritual without interference.`,
				description: "Wide-shouldered man in a tarred oilskin coat; unblinking watery eyes and thick scarred knuckles.",
				injuries: "",
				mental: "Fanatically calm and utterly detached from ordinary human sympathy.",
				spells: "Breath of the Deep",
				trait: `Oversees smuggling along ${mention(n.pier)} and leads the tide choir at night.`,
				notes: [],
			},
		],
		locations: [
			{
				name: "Saltmarsh Pier",
				description: `A rotting timber wharf wrapped in winter fog at the edge of town. ${mention(n.client)} keeps the harbor ledger in the cramped toll office here.`,
				notes: [
					{
						title: "",
						text: "- A cracked lantern hangs beside the empty moorings.\n- Dragged crate marks lead along the wet stones toward the boathouse.",
					},
				],
			},
			{
				name: "Blackwater Boathouse",
				description: `A sagging stone-and-timber shed perched directly over a flooded sea channel. ${mention(n.missing)} is locked inside its damp cellar while the tide rises.`,
				notes: [
					{
						title: "",
						text: "- Iron grates open onto the dark harbor water.\n- Chalk tide-sigils are smeared across the interior rafters.",
					},
				],
			},
			{
				name: "Esoteric Order of the Tide",
				description: `A coastal cult led locally by ${mention(n.foreman)}. Because it is a faction card, it is stored alongside locations.`,
				notes: [],
			},
		],
		session: {
			name: "Session 1 - Low Tide at the Pier",
			notes: [
				{
					title: "Keeper Preparation",
					text: "Play the scenes in order. Scene 2 already includes a prebuilt CoC 7e encounter with automatic DEX ordering, Sanity rule card, and spell reference.",
				},
			],
			scenes: [
				{
					summary: `Rain beads on the windows of the harbor office at ${mention(n.pier)}. ${mention(n.client)} spreads out the torn night ledger: the lighthouse boat never returned, and a heavy brass key was left dripping on the counter.`,
					goal: "Inspect the pier and ledger to track where the keeper was taken.",
					stakes: `If the investigators stall until high tide, the ritual inside ${mention(n.boathouse)} will begin.`,
					location: "Saltmarsh Pier",
					notes: [
						{
							title: "Clues & Checks",
							text: "- Spot Hidden: greenish fish-scale residue on the brass key.\n- Library Use: old town records tie the vanished boats to the same winter neap tides.\n- Occult (Hard): the ink symbol inside the ledger belongs to the local tide cult.",
						},
					],
					hasEncounter: false,
				},
				{
					summary: `Lantern light catches wet shapes emerging from the slipway outside ${mention(n.boathouse)}. ${mention(n.foreman)} lifts a salt-crusted chime while pale figures rise from the black water.`,
					goal: "Survive the ambush, break through the tide guards, and reach the boathouse cellar.",
					stakes: "Losing momentum lets the cult drag the captive toward the flooded channel.",
					location: "Blackwater Boathouse",
					notes: [
						{
							title: "Keeper Tips",
							text: "Ask for a Sanity roll (0/1D4 or 0/1D6) when the Mythos creatures enter the lantern light. Initiative follows DEX automatically.",
						},
					],
					hasEncounter: true,
				},
				{
					summary: `Beneath the floorboards, the investigators find ${mention(n.missing)} bound beside a soaked leather folio and a bronze bell carved with spiraling waves.`,
					goal: `Free ${mention(n.missing)} and decide whether to destroy or study the relics of the ${mention(n.faction)}.`,
					stakes: "Keeping the folio invites nightmares and future trouble from the outer reef.",
					location: "Blackwater Boathouse cellar",
					notes: [],
					hasEncounter: false,
				},
			],
		},
		encounter: {
			name: "Ambush at Blackwater Boathouse",
			hybridName: "Deep One Hybrid",
			deepOneName: "Deep One",
			cantorName: "Tide Cantor",
			sanityRuleTile: {
				title: "SAN Roll · Глузд",
				entries: [
					"D100 ≤ current SAN → first loss, else second",
					"When an investigator encounters horror, roll 1D100 against current Sanity. A result at or below that score applies the first loss; otherwise apply the second.\n\nExample. Seeing a Deep One costs 0/1D6. A single loss of 5 or more calls for an INT roll for Temporary Insanity.",
				],
			},
			spellTile: {
				title: "Breath of the Deep",
				entries: [
					"8 MP; 1D6 SAN · 1 round",
					"The target's lungs fill with seawater after an opposed POW roll. The victim takes 1D8 damage each round until making an Extreme CON roll (one-fifth CON or less) to expel the water.",
				],
			},
			noteTile: {
				title: "Ambush Tactics",
				text: `- Ready firearms act at DEX + 50 ({@variantrule Firearms · Range||Firearms Rules}); toggle firearm readiness directly in the tracker.\n- Call for {@variantrule SAN Roll · Глузд||SAN rolls} ({@dice 1d100}) when ${mention(n.foreman)} drops the lantern or the {@creature Deep One|COC7} surfaces (0/{@dice 1d6}).\n- The hybrids try to shove investigators toward the flooded grates while the cantor channels {@spell Breath of the Deep}.`,
			},
		},
	};
}

function buildUkrainianContent(): CocDemoCampaignContent {
	const n = UK_NAMES;
	return {
		campaignName: "Туман над пірсом Солтмарш",
		description: `Коротка стартова таємниця для Call of Cthulhu 7e, події якої відбуваються у 1924 році. Портова писарка ${mention(n.client)} найняла ${mention(n.investigator1)} і ${mention(n.investigator2)}, коли її брат ${mention(n.missing)}, доглядач маяка, зник у зимовому тумані біля ${mention(n.pier)}.\n\nЗалиті сіллю журнали ведуть до ${mention(n.boathouse)} і таємничого культу ${mention(n.faction)}.\n\n*Натисніть на будь-яке ім'я в квадратних дужках, щоб відкрити його картку. Пишіть такі самі квадратні дужки у власних нотатках, щоб створювати посилання.*`,
		notes: [
			{
				title: "Як користуватися демо",
				text: `- Відкрийте розділи **Дослідники**, **NPC** та **Локації**, щоб побачити готові картки CoC 7e.\n- Відкрийте сесію нижче: там сцени з доказами, ставками та готовим енкаунтером з автоматичним порядком за DEX.\n- Натисніть **Ctrl+K** у текстовому полі, щоб додати посилання на дослідника, NPC чи локацію.\n- **Ctrl+B** відкриває бестіарій, **Ctrl+D** кубики, а **Екран Хранителя** дає швидкий доступ до правил і таблиць глузду.\n- Цю кампанію можна видалити будь-коли.`,
			},
			{
				title: "Зачіпки та чутки",
				text: `- Докери відмовляються лишатися на ${mention(n.pier)} після опівночі, відколи під водою почав гудіти мідний дзвін.\n- ${mention(n.foreman)} бачили з мокрою шкіряною сумкою біля ${mention(n.boathouse)}.`,
			},
		],
		characters: [
			{
				firstName: "Клара",
				lastName: "Венс",
				occupation: "Приватна детективка",
				age: 32,
				dex: 65,
				hp: 11,
				san: 55,
				luck: 50,
				keySkills: "Помічати приховане 65%, Психологія 60%, Скритність 55%, Пістолет 50%, Злам замків 45%",
				motivation: `З'ясувати, що сталося з ${mention(n.missing)}, і розкрити правду про зникнення на узбережжі.`,
				description: "Потертий вовняний плащ, пильний сірий погляд, кишеньковий записник із графіками припливів і доглянутий револьвер .38.",
				injuries: "",
				mental: "Поки що врівноважена; почувається неспокійно в густому тумані.",
				spells: "",
				trait: "Зосереджена й уперта. Одразу помічає дрібні розбіжності в показах і документах.",
				notes: [],
			},
			{
				firstName: "Д-р Артур",
				lastName: "Гейл",
				occupation: "Лікар",
				age: 41,
				dex: 50,
				hp: 12,
				san: 60,
				luck: 45,
				keySkills: "Медицина 70%, Перша допомога 65%, Пошук у бібліотеці 60%, Біологія 50%, Переконання 45%",
				motivation: "Розібратися з дивною солоною лихоманкою, на яку хворіють моряки, що повернулися з рифу.",
				description: "Охайний твідовий костюм під темним плащем, запотілі від бризок окуляри й потерта шкіряна лікарська валізка.",
				injuries: "",
				mental: "Спокійний і зібраний; скептично ставиться до місцевих забобонів.",
				spells: "",
				trait: "Зберігає холоднокровність під тиском і щиро переймається пацієнтами, хоч і захоплюється медичними аномаліями.",
				notes: [],
			},
		],
		npc: [
			{
				firstName: "Марта",
				lastName: "Голловей",
				occupation: "Портова писарка",
				age: 54,
				dex: 45,
				hp: 10,
				san: 50,
				luck: 55,
				keySkills: "Бухгалтерія 60%, Пошук у бібліотеці 55%, Переконання 45%",
				motivation: `Повернути брата ${mention(n.missing)} до того, як портова влада опечатає маяк.`,
				description: "Сліди чорнила на манжетах, туго зібране сиве волосся, у руках складений вантажний маніфест.",
				injuries: "",
				mental: "Стривожена й виснажена безсонням.",
				spells: "",
				trait: "Тихо спостережлива. Тримає копії журналів вантажів під замком у шухляді.",
				notes: [],
			},
			{
				firstName: "Томас",
				lastName: "Голловей",
				occupation: "Доглядач маяка",
				age: 49,
				dex: 50,
				hp: 11,
				san: 38,
				luck: 40,
				keySkills: "Помічати приховане 60%, Механіка 55%, Навігація 50%",
				motivation: "Застерегти чужинців від дзвона, що гуде під палями пірсу.",
				description: "Виснажене тіло, обпалені сіллю руки, порожній погляд.",
				injuries: "Синці на зап'ястях від грубого каната.",
				mental: "Приголомшений нічними кошмарами про спів під чорною водою.",
				spells: "",
				trait: `Почув спів усередині ${mention(n.boathouse)} і намагався зупинити ${mention(n.foreman)}.`,
				notes: [],
			},
			{
				firstName: "Сайлас",
				lastName: "Марш",
				occupation: "Наглядач доків",
				age: 46,
				dex: 60,
				hp: 12,
				san: 25,
				luck: 45,
				keySkills: "Окультизм 60%, Бійка 55%, Залякування 55%, Скритність 50%",
				motivation: `Служити ${mention(n.faction)} і довести до кінця ритуал відпливу без перешкод.`,
				description: "Широкоплечий чоловік у просмоленому плащі, немигаючі вологі очі та пошрамовані кісточки пальців.",
				injuries: "",
				mental: "Фанатично спокійний і повністю байдужий до людського страждання.",
				spells: "Breath of the Deep",
				trait: `Керує контрабандою на ${mention(n.pier)} і збирає нічний хор біля води.`,
				notes: [],
			},
		],
		locations: [
			{
				name: "Пірс Солтмарш",
				description: `Напівзогнилий дерев'яний причал, оповитий зимовим туманом на краю містечка. Тут у тісній конторі ${mention(n.client)} веде портові журнали.`,
				notes: [
					{
						title: "",
						text: "- Над порожніми причалами гойдається тріснутий ліхтар.\n- Сліди волочіння ящиків тягнуться мокрим камінням у бік майстерні.",
					},
				],
			},
			{
				name: "Човнова майстерня Блеквотер",
				description: `Похилена кам'яно-дерев'яна будівля просто над затопленим каналом. У її вологому підвалі тримають ${mention(n.missing)}, поки вода прибуває.`,
				notes: [
					{
						title: "",
						text: "- Залізні ґрати виходять просто в чорну воду затоки.\n- На балках під дахом крейдою нанесені знаки припливу.",
					},
				],
			},
			{
				name: "Таємний орден Припливу",
				description: `Прибережний культ, місцевий осередок якого очолює ${mention(n.foreman)}. Це картка фракції, тому вона зберігається серед локацій.`,
				notes: [],
			},
		],
		session: {
			name: "Сесія 1 - Відплив біля пірсу",
			notes: [
				{
					title: "Підготовка Хранителя",
					text: "Ведіть сцени по порядку. У сцені 2 уже підготовлено енкаунтер CoC 7e з автоматичним порядком за DEX, правилом перевірки глузду та карткою закляття.",
				},
			],
			scenes: [
				{
					summary: `Дощ стікає по шибках портової контори біля ${mention(n.pier)}. ${mention(n.client)} розкладає надірваний нічний журнал: човен доглядача так і не повернувся, а на прилавку залишили важкий латунний ключ, із якого капала вода.`,
					goal: "Оглянути пірс і журнал, щоб знайти слід зниклого доглядача.",
					stakes: `Якщо дослідники забаряться до припливу, у ${mention(n.boathouse)} почнеться ритуал.`,
					location: "Пірс Солтмарш",
					notes: [
						{
							title: "Докази й перевірки",
							text: "- Помічати приховане: зеленувата риб'яча луска на латунному ключі.\n- Пошук у бібліотеці: старі записи пов'язують зниклі човни з однаковими зимовими відпливами.\n- Окультизм (складна): знак чорнилом у журналі належить місцевому культу припливу.",
						},
					],
					hasEncounter: false,
				},
				{
					summary: `Світло ліхтаря вихоплює мокрі постаті на схилі біля ${mention(n.boathouse)}. ${mention(n.foreman)} піднімає вкритий сіллю дзвоник, а з чорної води підіймаються бліді тіні.`,
					goal: "Пережити засідку, прорватися крізь вартових припливу та дістатися підвалу майстерні.",
					stakes: "Зволікання дозволить культистам затягнути бранця до затопленого каналу.",
					location: "Човнова майстерня Блеквотер",
					notes: [
						{
							title: "Поради Хранителю",
							text: "Попросіть перевірку глузду (0/1D4 або 0/1D6), щойно істоти Міфів вийдуть на світло ліхтаря. Ініціатива сортується за DEX автоматично.",
						},
					],
					hasEncounter: true,
				},
				{
					summary: `Під дошками підлоги дослідники знаходять ${mention(n.missing)}, прив'язаного поруч із промоклим шкіряним фоліантом і бронзовим дзвоном, укритим спіралями хвиль.`,
					goal: `Звільнити ${mention(n.missing)} і вирішити, знищити чи дослідити реліквії ${mention(n.faction)}.`,
					stakes: "Якщо залишити фоліант собі, це притягне кошмари й нову увагу з дальнього рифу.",
					location: "Підвал майстерні Блеквотер",
					notes: [],
					hasEncounter: false,
				},
			],
		},
		encounter: {
			name: "Засідка біля майстерні Блеквотер",
			hybridName: "Гібрид Глибоководного",
			deepOneName: "Глибоководний",
			cantorName: "Кантор Припливу",
			sanityRuleTile: {
				title: "Перевірка глузду",
				entries: [
					"D100 ≤ поточний SAN → перша втрата, інакше друга",
					"Коли дослідник стикається з жахом, кинь 1D100 і порівняй із поточним глуздом (SAN). Якщо результат не перевищує значення — застосуй першу втрату, інакше другу.\n\nПриклад. Поява Глибоководного коштує 0/1D6. Одноразова втрата 5 або більше вимагає перевірки INT на тимчасове божевілля.",
				],
			},
			spellTile: {
				title: "Breath of the Deep",
				entries: [
					"8 MP; 1D6 SAN · 1 раунд",
					"Легені цілі наповнюються морською водою після протиставленої перевірки POW. Жертва отримує 1D8 шкоди щораунду, доки не пройде надзвичайну перевірку CON (одна п'ята CON або менше).",
				],
			},
			noteTile: {
				title: "Тактика засідки",
				text: `- Готова до пострілу вогнепальна зброя діє на DEX + 50 ({@variantrule Firearms · Range||Правила стрільби}); прапорець готовності перемикається прямо в трекері.\n- Попросіть {@variantrule SAN Roll · Глузд||перевірку SAN} ({@dice 1d100}), коли ${mention(n.foreman)} опускає ліхтар або {@creature Deep One|COC7|Глибоководний} виринає з води (0/{@dice 1d6}).\n- Гібриди намагаються відтіснити дослідників до затоплених ґрат, поки кантор творить {@spell Breath of the Deep}.`,
			},
		},
	};
}

export function getCocDemoCampaignContent(
	language: string | null | undefined,
): CocDemoCampaignContent {
	return resolveDemoCampaignLanguage(language) === "uk"
		? buildUkrainianContent()
		: buildEnglishContent();
}
