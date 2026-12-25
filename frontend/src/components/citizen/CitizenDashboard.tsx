import Shelters from "@/components/shelters/Shelters";
import Link from "next/link";
import { useLiveUpdates } from "@/lib/live";
import { useEffect, useState, useCallback } from "react";
import NotificationBell from "@/components/shared/NotificationBell";
import { Activity, ArrowUpRight, CircleCheck, Clock3, Files, Inbox, LogOut } from "lucide-react";
import ReportHistory from "./ReportHistory";
import ReportForm from "./ReportForm";
import { loadReports } from "./incidentApi";
import { examples, status, type Report } from "./reports";

type Props = {name:string; exit:()=>Promise<void>; message:string};

export default function CitizenDashboard({name,exit,message}:Props) {
  const [demo,setDemo] = useState(false);
  const [own,setOwn] = useState<Report[]>([]);
  const [state,setState] = useState<"loading"|"ready"|"failed">("loading");
  const [attempt,setAttempt] = useState(0);
  useLiveUpdates(useCallback((kind:string)=>{
    if(kind==="sync" || kind==="incident.updated")setAttempt(n=>n+1);
  },[]));
  const [receipt,setReceipt] = useState("");
  useEffect(()=>{
    let active=true;
    loadReports().then(items=>{
      if(active){ setOwn(items); setState("ready"); }
    }).catch(()=>{ if(active) setState("failed"); });
    return ()=>{active=false;};
  },[attempt]);
  const reports = demo ? examples : own;
  const resolved = reports.filter(r=>status(r)==="Resolved").length;
  const metrics = [
    {label:"Total reports",value:reports.length,icon:Files},
    {label:"Active",value:reports.length-resolved,icon:Clock3},
    {label:"Resolved",value:resolved,icon:CircleCheck}
  ];
  return <>
    <a className="sr-only focus:not-sr-only" href="#history">Skip to reports</a>
    <header className="border-b bg-white">
      <nav aria-label="Citizen navigation" className="mx-auto flex max-w-6xl flex-wrap items-center gap-5 px-5 py-5">
        <span className="flex items-center gap-2 text-xl font-bold tracking-tight"><Activity className="rounded-lg bg-primary p-1.5 text-white" size={34}/>ResQNet</span>
        <a href="#shelters" className="text-sm font-semibold text-primary">Shelters</a>
        <a href="#history" className="ml-6 hidden text-sm font-semibold text-primary sm:block">My reports</a>
        <Link href="/status" className="hidden items-center gap-1 text-sm text-slate-600 sm:flex">System status<ArrowUpRight size={15}/></Link>
        <NotificationBell/>
        <button onClick={exit} className="ml-auto flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium"><LogOut size={16}/>Sign out</button>
      </nav>
    </header>
    <main className="mx-auto max-w-6xl px-5 pb-14">
      <p className="py-4 text-sm text-slate-600"><strong>Local demo</strong> · No emergency help can be dispatched.</p>
      {message && <p role="alert">{message}</p>}
      <section className="banner relative isolate overflow-hidden rounded-2xl p-7 text-white sm:p-10">
        <svg aria-hidden viewBox="0 0 400 250" className="absolute right-0 top-0 -z-10 hidden h-full lg:block">
          {[36,72,108,144].map(r=><circle key={r} cx="230" cy="125" r={r} stroke="#99f6e4" fill="none" opacity=".28"/>)}
          <path d="M0 220 L88 172 L155 188 L230 125 L295 142 L385 45" fill="none" stroke="#95e5cd" strokeDasharray="5 6" strokeWidth="2"/>
          <circle cx="230" cy="125" r="17" fill="#89efd0" opacity=".4"/><circle cx="230" cy="125" r="8" fill="#aeffde"/>
          <circle cx="88" cy="172" r="5" fill="white"/><circle cx="295" cy="142" r="5" fill="white"/>
        </svg>
        <p className="text-sm font-medium text-teal-100">Citizen workspace</p>
        <h1 className="mt-3 max-w-xl break-words text-3xl font-semibold tracking-tight sm:text-4xl">Welcome, {name}</h1>
        <p className="mt-3 max-w-md text-teal-50">Review your reports and follow each response.</p>
        <ReportForm saved={item=>{
          setDemo(false);
          setReceipt(item.id);
          setOwn(previous=>[item,...previous.filter(r=>r.id!==item.id)]);
          setAttempt(n=>n+1);
        }}/>
      </section>
      {receipt && <p role="status" className="mt-4 break-all rounded-xl border border-teal-200 bg-teal-50 p-4">Demo report saved · {receipt}</p>}
      <div className="mb-4 mt-8 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{demo ? "Sample overview" : "Overview"}</h2>
        <button aria-pressed={demo} className="py-2 text-sm font-semibold text-primary underline underline-offset-4" onClick={()=>setDemo(!demo)}>{demo ? "Hide sample reports" : "View sample reports"}</button>
      </div>
      <dl className="grid grid-cols-3 gap-2 sm:gap-5">
        {metrics.map(({label,value,icon:Icon})=><div key={label} className="relative rounded-xl border bg-white p-3 sm:p-6">
          <dt className="text-xs font-medium text-slate-600 sm:text-base">{label}<Icon aria-hidden className="absolute right-6 top-6 hidden rounded-xl bg-teal-50 p-3 text-primary sm:block" size={48}/></dt>
          <dd className="mt-2 text-3xl font-semibold">{!demo && state!=="ready" ? "—" : value}</dd>
        </div>)}
      </dl>
      <section id="history" tabIndex={-1} className="mt-6 scroll-mt-5 rounded-2xl border bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b p-6">
          <h2 className="text-lg font-semibold">{demo ? "Sample reports · Fictional data" : "My reports"}</h2>
          {!demo && <button className="text-sm font-semibold text-primary underline" disabled={state==="loading"} onClick={()=>{setState("loading");setAttempt(n=>n+1);}}>Refresh reports</button>}
        </div>
        {!demo && state==="loading" ? <p role="status" className="p-6">Loading reports…</p> : !demo && state==="failed" ? <p className="p-6">Could not load reports. <button className="underline" onClick={()=>{setState("loading");setAttempt(n=>n+1);}}>Retry</button></p> : reports.length ? <ReportHistory key={demo?"demo":receipt} reports={reports} demo={demo} refresh={()=>setAttempt(n=>n+1)}/> : <div className="px-5 py-12 text-center">
          <Inbox className="mx-auto mb-4 text-primary" size={36}/>
          <h3 className="font-semibold">No reports yet</h3>
          <p className="mt-2 text-sm text-slate-600">Submit a demo report to see its status here.</p>
        </div>}
      </section>
      <Shelters/>
      <Link href="/status" className="mt-6 block text-sm text-primary underline sm:hidden">System status</Link>
    </main>
  </>;
}
