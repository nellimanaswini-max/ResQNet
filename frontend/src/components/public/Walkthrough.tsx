"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import ResponseMap from "./ResponseMap";

const stages=[
  ["Flooding reported","A citizen marks Lake Road on the map and reports that rising water has trapped three people."],
  ["Priority reviewed","An operator checks the report, considers the AI suggestion and decides how urgently to respond."],
  ["Volunteer assigned","A volunteer accepts the task. Operations reserves supplies and the citizen sees the status change."],
  ["Report resolved","The volunteer completes the task. Operations confirms the outcome and shares a summary with the citizen."],
];

export default function Walkthrough(){
  const [step,select]=useState(0);
  return <section id="walkthrough" aria-label="Sample incident walkthrough" className="scroll-mt-6 overflow-hidden rounded-3xl border border-white/25 bg-white text-[#143a36] shadow-2xl shadow-black/15">
    <div className="relative">
      <ResponseMap step={step}/>
      <span className="absolute left-4 top-4 rounded-full bg-white px-3 py-1.5 text-xs font-semibold shadow-sm">Fictional incident</span>
    </div>
    <div className="p-5 sm:p-7">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-widest text-primary">Step {step+1} of 4</p>
        <div className="flex gap-1" aria-hidden>{stages.map(([name],i)=><span key={name} className={"h-1.5 w-6 rounded-full "+(i<=step?"bg-primary":"bg-slate-200")}/>)}</div>
      </div>
      <div aria-live="polite" aria-atomic="true" className="min-h-32 pt-3 sm:min-h-28">
        <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">{stages[step][0]}</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">{stages[step][1]}</p>
      </div>
      <div className="mt-4 flex items-center justify-between">
        <button disabled={!step} onClick={()=>select(step-1)} aria-label="Previous step" className="rounded-full border border-slate-300 p-3 disabled:opacity-30"><ArrowLeft size={18}/></button>
        <button onClick={()=>select((step+1)%stages.length)} className="flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-white hover:bg-teal-900">
          {step===3?"Start again":"Next step"}<ArrowRight size={17}/>
        </button>
      </div>
    </div>
  </section>;
}
