import { Building2, CircleCheck, House, Waves } from "lucide-react";

const roads = [
  "M-20 124L212 52L384 70L660 22", "M-10 246L245 163L476 163L650 232",
  "M60 -10L102 142L169 322","M191 -20L218 112L290 340",
  "M370 -20L406 119L538 340","M553 -20L503 77L484 163L605 345",
  "M-20 304L229 231L405 234L644 298"
];

export default function ResponseMap({step}:{step:number}){
  return <svg viewBox="0 0 620 320" className="block w-full" role="img" aria-label="Fictional map showing Lake Road, the operations center and a shelter across the river">
    <defs>
      <pattern id="blocks" width="104" height="78" patternUnits="userSpaceOnUse" patternTransform="rotate(-17)">
        <rect width="104" height="78" fill="#e9efea"/>
        <path d="M0 0H104V78H0Z M0 39H104 M55 0V78" stroke="#fff" strokeWidth="5" fill="none"/>
        <path d="M9 10h13v18H9z M27 10h20v10H27z M65 9h29v21H65z M8 48h37v19H8z M65 48h10v20H65z M81 48h14v20H81z" fill="#d8e3de"/>
      </pattern>
      <pattern id="east" href="#blocks" patternTransform="rotate(21)"/>
      <pattern id="water" width="36" height="18" patternUnits="userSpaceOnUse">
        <path d="M1 8q5 -4 10 0t10 0" stroke="#ecffff" strokeOpacity=".55" fill="none" strokeWidth="2"/>
      </pattern>
      <filter id="lift" x="-50%" y="-50%" width="200%" height="220%">
        <feDropShadow dx="0" dy="4" stdDeviation="5" floodColor="#113b32" floodOpacity=".22"/>
      </filter>
    </defs>
    <rect width="620" height="320" fill="url(#blocks)"/>
    <path d="M310 0H620V320H245Z" fill="url(#east)"/>
    <path d="M0 0H147L126 70L35 99L0 79Z M405 255L492 231L538 320H373Z M542 91L620 65V164L564 146Z" fill="#b9dfbf"/>
    <g fill="#8cc8a3">
      {[[32,25],[52,57],[77,34],[102,42],[440,299],[461,267],[489,295],[579,112],[601,122]].map(([x,y])=><circle key={x} cx={x} cy={y} r="9"/>)}
    </g>
    {["#d0dcd6","#fff"].map((color,i)=><g key={color} stroke={color} strokeWidth={i?10:14} fill="none">
      {roads.map(d=><path key={d} d={d}/>)}
    </g>)}
    {["#8acdd2","#a1dfe3","url(#water)"].map((color,i)=><path key={color} d="M298 -60C240 69 436 90 344 192S175 243 193 370" stroke={color} strokeWidth={i?62:70} fill="none"/>)}
    <path d="M273 163H446" stroke="#88aba9" strokeWidth="26"/>
    <path d="M273 163H446" stroke="#fff" strokeWidth="18"/>
    <path d="M153 194L245 163H484L505 76" stroke="#006355" strokeWidth="5" opacity={step>=1?1:0.34} strokeDasharray="8 9" strokeLinecap="round" fill="none"/>
    <g transform="translate(153 194)">
      <circle r="59" fill="#fb714e" opacity=".14"/>
      <circle r="42" fill="none" stroke="#df6749" opacity=".65" strokeWidth="2"/>
      <circle r="9" fill="#14433a" stroke="white" strokeWidth="4"/>
      <g filter="url(#lift)">
        <path d="M0 -10C-10 -25 -35 -45 -35 -65A35 35 0 1 1 35 -65C35 -45 10 -25 0 -10Z" stroke="white" strokeWidth="5" fill={step===3?"#006355":"#d94c30"}/>
        {step===3?<CircleCheck x="-17" y="-82" size={34} color="white"/>:<Waves x="-17" y="-82" size={34} color="white"/>}
        <rect x="-65" y="17" width="130" height="38" fill="white" rx="10"/>
        <text y="42" textAnchor="middle" fontWeight="600" fontSize="20" fill="#143a36">Lake Road</text>
      </g>
    </g>
    <g filter="url(#lift)" fill="#006355" stroke="white" strokeWidth="4">
      <circle cx="505" cy="76" r="29"/><circle cx="548" cy="259" r="25"/>
    </g>
    <Building2 x="490" y="61" size={30} color="white"/>
    <House x="535" y="246" size={26} color="white"/>
    {step===2 && <g transform="translate(360 163)"><circle r="25" fill="#006355" opacity=".2"/><circle r="13" fill="#006355" stroke="white" strokeWidth="4"/></g>}
  </svg>;
}
