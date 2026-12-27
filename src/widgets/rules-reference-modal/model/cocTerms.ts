export type Entry = {tab:string;name:string;title?:string;en:string;uk:string;short?:string;profiles?:{name:string;title?:string}[]};
const aliases:Record<string,string[]> = {
	"Dodge":["dodges","dodging","ухилятися","ухилитися","ухиленням","ухиленні","ухиляється"],
	"Fighting (Brawl)":["Fighting","Brawl","бійка","бійки","навички ближнього бою"],
	"Melee · Fight Back":["close combat","attack & defense","melee","fight back","fighting back","counterattack","counterattacks","зустрічний удар","зустрічного удару","ближній бій","ближньому бою"],
	"Firearms · Range":["firearms","firearm","firearms rules","gunfire","point-blank range","point blank","вогнепальна зброя","вогнепальної зброї","стрільби","постріл упритул"],
	"Firearms (Handgun)":["handgun","handguns","пістолет","пістолета"],
	"Firearms (Rifle/Shotgun)":["rifle","shotgun","гвинтівка","дробовик"],
	"Fighting Maneuvers":["maneuver","maneuvers","маневр","маневру","маневром"],
	"Dive for Cover":["diving for cover","стрибка в укриття"],
	"Major Wound · MW":["major wound","major wounds","MW","тяжка рана","тяжкій рані","тяжке поранення","тяжкого поранення","тяжку рану","тяжкої рани","тяжких ран"],
	"Unconscious · Dying":["unconscious","unconsciousness","dying","непритомність","при смерті"],
	"SAN Roll · Глузд":["sanity","sanity roll","sanity check","SAN","SAN roll","глузд","глузду","глуздом"],
	"Magic Points":["MP","magic point","очок магії"],
	"Difficulty & SL":["difficulty","SL","levels of success","level of success","degrees of success","regular success","hard success","extreme success","рівні успіху","рівня успіху","рівень успіху","складність"],
	"Critical & Fumble":["critical","critical success","criticals","fumble","fumbles","критичний успіх","катастрофічний провал"],
	"Bonus & Penalty Dice":["+1B","+2B","+1P","+2P","бонусні кубики","bonus die","bonus dice","penalty die","penalty dice","бонусний кубик","штрафний кубик","штрафні кубики"],
	"Luck & Group Luck":["luck","group luck","удача","удачі"],
	"Opposed Roll":["opposed rolls","opposed test"],
	"Skill & Characteristic Rolls":["skill roll","skill rolls","characteristic roll","characteristic rolls","перевірку навички","перевірка навички"],
	"Push Roll":["pushed roll","pushed rolls","push a roll"],
	"Bouts of Madness":["bout of madness","нападу божевілля"],
	"Phobias":["phobia","фобія"],"Manias":["mania","манія"],
	"First Aid":["першої допомоги","першу допомогу"],"Medicine":["медицина","медицини"],
	"Rituals":["ritual"],"Mythos Tomes":["mythos tome"],"Artifacts":["artifact"],
	"Fire & falling":["falling","fire damage"],"Poison & disease":["poison","disease"],
	"Initiative":["initiative order","round order","ініціативи"],
	"Surprise":["surprise attack"],"Chases":["chase"],
};

export function buildTerms(rows:Entry[]) {
	const byWord = new Map<string,Entry[]>();
	function add(word:string|undefined,row:Entry) {
		if (!word?.trim() || word.length>160) return;
		const key=word.trim().toLowerCase();
		const entries=byWord.get(key) ?? [];
		if (!entries.includes(row)) entries.push(row);
		byWord.set(key,entries);
	}
	const entries=rows.filter(r=>r.tab!=="quick").sort((a,b)=>Number(b.tab==="skills")-Number(a.tab==="skills"));
	for(const r of entries) {
		add(r.name,r);
		add(r.title,r);
	}
	for(const r of entries) {
		if(Object.hasOwn(aliases,r.name)) for(const word of aliases[r.name]) add(word,r);
		for(const profile of r.profiles??[]) {
			add(profile.name,r);
			add(profile.title,r);
		}
		if(r.name.endsWith(" · Quick start")) add(r.name.split(" · ")[0],r);
	}
	const pattern=[...byWord.keys()].sort((a,b)=>b.length-a.length)
		.map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|");
	const rx=new RegExp("(?<![\\p{L}\\p{N}_])(\\d*d\\d+"+(pattern?"|"+pattern:"")+")(?![\\p{L}\\p{N}_])","giu");
	return (text:string,current?:Pick<Entry,"name"|"tab">)=>text.split(rx).map((part,i)=>{
		const term=i%2 ? byWord.get(part.toLowerCase())?.find(r=>r.tab!==current?.tab||r.name!==current.name) : undefined;
		return {part,term,dice:i%2===1 && /^\d*d\d+$/i.test(part)};
	});
}
