import { useId } from "react";
import "./CocFlowcharts.css";

type Box = [x:number,y:number,w:number,h:number,title:string,text?:string,style?:string];
type Label = [x:number,y:number,text:string];
type Chart = {title:string;height:number; boxes:Box[]; arrows:string[]; labels:Label[];divider?:number};

function combat(uk:boolean):Chart {
	return {
		title: uk?"Перебіг бою":"Combat Flow Chart", height:1260,
		boxes:[
			[34,94,422,168,uk?"Черговість атак":"Order of attack",uk?
				"Від найвищої DEX до найнижчої.\nПостріл із готової зброї — DEX + 50.\nЯкщо зброю треба дістати — звичайна DEX.":
				"Highest DEX acts first.\nFire a readied gun at DEX + 50.\nIf you must draw it first, use normal DEX.","key"],
			[544,94,422,168,uk?"Раптовий напад":"Surprise attack",uk?
				"Чи помітила ціль загрозу?\nЗа потреби перевір Spot Hidden, Listen або Psychology.":
				"Did the target anticipate the attack?\nCheck Spot Hidden, Listen or Psychology as appropriate."],
			[34,316,470,234,uk?"Дії за чергою DEX":"Resolve in DEX order",uk?
				"1. Атакуй, виконай маневр або тікай.\n2. У ближньому бою захисник обирає ухилення, удар у відповідь або маневр.\n3. Обидва кидають D100 і порівнюють рівні успіху.":
				"1. Attack, maneuver or flee.\n2. In melee, the defender chooses Dodge, Fight Back or a maneuver.\n3. Both sides roll D100 and compare levels of success.","steps"],
			[544,316,188,168,uk?"Так":"Yes",uk?"Дотримуйся звичайної черги DEX.":"Use the normal DEX order.","safe"],
			[754,316,212,168,uk?"Ні":"No",uk?"Автовлучання або бонусний кубик на розсуд Хранителя.":"The Keeper grants an automatic hit or a bonus die.","warn"],
			[34,624,196,278,uk?"Ухилення":"Dodge",uk?
				"Нападник має перевершити успіх захисника.\nЗа рівності захисник ухиляється.\nОбидва провалили — шкоди немає.":
				"An attack must beat the defense to hit.\nA tie favors the defender.\nIf both fail, neither deals damage."],
			[248,624,196,278,uk?"Удар у відповідь":"Fight Back",uk?
				"Вищий успіх завдає шкоди.\nЗа рівного успіху влучає нападник.\nОбидва провалили — шкоди немає.":
				"Higher success deals damage.\nA successful tie favors the attacker.\nIf both fail, neither deals damage."],
			[462,624,196,278,uk?"Маневр":"Maneuver",uk?
				"Порівняй успіхи як для удару у відповідь.\nЗамість шкоди застосуй заявлений ефект маневру.":
				"Compare results as for Fight Back.\nA winning maneuver applies the intended effect instead of damage."],
			[684,550,282,352,uk?"Перед маневром":"Before a maneuver",uk?
				"Порівняй Build.\nЯкщо ініціатор менший, за кожен пункт різниці додай один штрафний кубик.\nВідставання на 3 або більше — маневр неможливий.":
				"Compare Build.\nIf the initiator is smaller, add one penalty die per point of difference.\nIf the initiator trails by 3 or more, the maneuver is impossible.","warn"],
			[34,946,624,68,uk?"Бойові кидки не можна повторювати через Push.":"Combat rolls cannot be pushed.","","key"],
			[34,1042,624,186,uk?"Чисельна перевага · Outnumbered":"Outnumbered?",uk?
				"Після ухилення або удару у відповідь наступні атаки зблизька проти цілі цього раунду отримують бонусний кубик. Якщо істота має кілька атак, спочатку вона може відповісти стільки разів, скільки має атак.":
				"After a Dodge or Fight Back, later melee attacks against that target this round gain one bonus die. A creature with multiple attacks can defend once per attack before this applies."],
			[684,946,282,282,uk?"Надзвичайний успіх":"Extreme success",uk?
				"Тупа зброя — максимальна шкода + максимум DB.\nПроникна — додатково кинь шкоду зброї.\nУдар у відповідь завдає звичайної шкоди.":
				"Blunt: maximum weapon damage + maximum DB.\nImpaling: also roll the weapon dice once.\nFight Back deals ordinary damage even on Extreme."],
		],
		arrows:["M456 178H544","M245 262V316","M638 262V316","M860 262V316",
			"M504 510L688 577","M269 550V587H132V624","M269 587H346V624","M346 587H560V624","M684 587H570",
			"M132 902V946","M346 902V946","M560 902V946"],
		labels:[],
	};
}

function damage(uk:boolean):Chart {
	const yes=uk?"Так":"Yes",no=uk?"Ні":"No",pass=uk?"Успіх":"Pass",fail=uk?"Провал":"Fail";
	return {
		title:uk?"Шкода й лікування":"Combat Damage & Healing",height:1500,divider:475,
		boxes:[
			[280,86,440,100,uk?"Шкода від одного удару":"Damage from a single hit",uk?"Спочатку відніми броню.":"Subtract armor first.","key"],
			[30,242,300,68,uk?"Менше ½ макс. HP":"Below ½ max HP"],
			[350,242,300,68,uk?"½ HP або більше, але менше максимуму":"At least half but below max HP"],
			[670,242,300,68,uk?"Макс. HP або більше":"Max HP or more"],
			[30,336,300,120,uk?"Звичайна шкода":"Regular damage",uk?"Відніми шкоду. Раніше отримана тяжка рана залишається.":"Deduct damage. Keep any existing major wound."],
			[350,336,300,120,uk?"Тяжка рана":"Major wound",uk?"Ціль падає. Якщо HP > 0, перевір CON. Провал — непритомність.":"Fall prone. If HP remain, roll CON. Failure means unconsciousness.","warn"],
			[670,336,300,120,uk?"Миттєва смерть":"Instant death",uk?"Стабілізація неможлива.":"No stabilization possible.","danger"],
			[352,500,296,88,uk?"HP впали до нуля":"HP fall to zero",uk?"Ціль непритомна.":"The target is unconscious.","key"],
			[352,625,296,122,uk?"Є тяжка рана?":"Major wound?",uk?"Перевір також попередні поранення.":"Check for earlier wounds too."],
			[26,542,242,220,uk?"Ні · відновлення":"No · recovery",uk?
				"+1 HP щодня.\nFirst Aid за годину +1 HP.\nMedicine того ж дня +1D3 HP, пізніше потрібен складний успіх.":
				"+1 HP each day.\nFirst Aid within an hour: +1 HP.\nMedicine today: +1D3 HP. Later, require Hard success.","safe"],
			[732,625,242,122,uk?"Так · помирає":"Yes · dying",uk?"Запиши D замість HP.":"Mark current HP with D.","danger"],
			[558,812,416,115,uk?"First Aid у цьому раунді?":"First Aid this round?",uk?"Чи вдалася перша допомога?":"Did someone succeed at First Aid?"],
			[26,812,320,115,uk?"Так · стан стабілізовано":"Yes · stabilized",uk?"Припини щораундові перевірки CON.":"Stop the round-by-round CON checks.","safe"],
			[558,1000,416,162,uk?"Ні · перевір CON":"No · roll CON",uk?
				"Наприкінці наступного раунду й кожного раунду далі. Успіх — знову перевір First Aid. Провал — смерть.":
				"At the end of the following round and every round after it. Pass: repeat the First Aid step. Fail: death.","danger"],
			[26,1000,320,130,uk?"Medicine за годину?":"Medicine within an hour?",uk?"Чи вдалося лікування після стабілізації?":"Did treatment succeed after stabilization?"],
			[148,1210,340,116,uk?"Ні · CON щогодини":"No · hourly CON",uk?"Успіх — ще година. Провал — знову помирає.":"Pass: gain another hour. Fail: return to dying.","warn"],
			[26,1374,462,98,uk?"Так · початок лікування":"Yes · recovery begins",uk?"Заміни D на 0 HP. Перевіряй CON щотижня.":"Replace D with 0 HP. Check CON weekly.","safe"],
			[558,1200,416,272,uk?"Загоєння тяжкої рани":"Major wound healing",uk?
				"Перевір CON щотижня.\nПровал — без змін. Успіх — +1D3 HP.\nНадзвичайний успіх — +2D3 HP.\nЗніми рану за такого успіху або від ½ макс. HP.\nБонус за догляд чи відпочинок. Штраф за погані умови або фатальну помилку лікаря.":
				"Roll CON at the end of each week.\nFail: no healing. Success: +1D3 HP.\nExtreme: +2D3 HP. Clear the wound on Extreme or at half max HP or more.\nBonus for care or comfortable rest. Penalty for poor conditions or a doctor’s fumble."],
		],
		arrows:["M500 186V214H180V242","M500 214V242","M500 214H820V242","M180 310V336","M500 310V336","M820 310V336",
			"M500 588V625","M352 686H268","M648 686H732","M853 747V812","M558 870H346","M186 927V1000",
			"M666 927V1000","M865 1000V927","M88 1130V1374","M229 1130V1210","M391 1210V1170H313V1130",
			"M445 1210V906H558","M488 1422H558"],
		labels:[[310,686,no],[690,686,yes],[445,870,yes],[666,963,no],[865,963,pass],
			[88,1250,yes],[229,1170,no],[351,1170,pass],[445,1066,fail]],
	};
}

export default function CocFlowcharts({uk,healing}:{uk:boolean;healing:boolean}) {
	// Narrow Keeper panels pair each threshold with its outcome before moving on.
	const sequence=healing ? [0,1,4,2,5,3,6,7,8,9,10,11,13,12,14,15,16,17] : [0,1,3,4,2,8,5,6,7,9,10,11];
	const id="arrow"+useId().replace(/:/g,"");
	const chart=healing?damage(uk):combat(uk);
	return <div className="CocFlow" tabIndex={0} role="region" aria-label={chart.title}>
		<div className="CocFlow__paper">
			<div className="CocFlow__canvas" data-chart={healing?"damage":"combat"} style={{aspectRatio:"1000 / "+chart.height}}>
				<h2>{chart.title}</h2>
				<svg aria-hidden="true" viewBox={"0 0 1000 "+chart.height}>
					<defs><marker id={id} orient="auto" markerUnits="userSpaceOnUse" markerWidth="12" markerHeight="12" refX="11" refY="6">
						<path d="M0 0L12 6L0 12L3 6Z" fill="currentColor"/>
					</marker></defs>
					{chart.divider && <path d={"M18 "+chart.divider+"H982"} stroke="currentColor" strokeWidth="3"/>}
					{chart.arrows.map(d=><path key={d} d={d} fill="none" stroke="currentColor" strokeWidth="2.6" markerEnd={"url(#"+id+")"}/>)}
				</svg>
				{chart.boxes.map(([x,y,w,h,title,body,tone],i)=>
					<div key={i} className="CocFlow__box" data-tone={tone} data-step={i} style={{order:sequence.indexOf(i),left:x/10+"%",top:y/chart.height*100+"%",width:w/10+"%",height:h/chart.height*100+"%"}}>
						<strong>{title}</strong>{body && <span>{body}</span>}
					</div>)}
				{chart.labels.map(([x,y,text])=><span key={x+"-"+y} className="CocFlow__answer" style={{left:x/10+"%",top:y/chart.height*100+"%"}}>{text}</span>)}
			</div>
		</div>
	</div>;
}
