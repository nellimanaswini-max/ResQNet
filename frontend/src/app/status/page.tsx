"use client";

import { useEffect, useState, useCallback } from "react";
import { Activity, Database, Monitor, RefreshCw, Server } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";

type State = "Checking" | "Ready" | "Unavailable" | "Unknown";

export default function Home() {
  const [status, setStatus] = useState<[State, State]>(["Checking", "Checking"]);
  const [time, setTime] = useState("");
  const check = useCallback(async () => {
    setStatus(["Checking", "Checking"]);
    try {
      const result = await api.get<{success:boolean; data?:{database:string}}>("/health", {
        validateStatus: code => code === 200 || code === 503,
      });
      if (result.status === 503) setStatus(["Ready", "Unavailable"]);
      else if (result.data.success && result.data.data?.database === "ready") setStatus(["Ready", "Ready"]);
      else setStatus(["Unknown", "Unknown"]);
    } catch {
      setStatus(["Unavailable", "Unknown"]);
    }
    setTime(new Date().toLocaleTimeString());
  }, []);
  useEffect(() => { void check(); }, [check]);

  const rows = [
    {icon: Monitor, label: "Web application", value: "Ready"},
    {icon: Server, label: "FastAPI service", value: status[0]},
    {icon: Database, label: "PostgreSQL database", value: status[1]},
  ];
  return <main className="mx-auto max-w-3xl px-5 py-10 sm:py-16">
    <header className="mb-8 flex items-center gap-3 text-2xl font-bold tracking-tight">
      <Activity className="rounded-xl bg-primary p-2 text-white" size={42}/> ResQNet
      <span className="ml-auto rounded-full border border-teal-800/20 px-3 py-1 text-xs tracking-wide text-primary">LOCAL DEMO</span>
    </header>
    <section className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
      <div className="banner p-7 text-white sm:p-10">
        <h1 className="text-4xl font-semibold tracking-tight">System status</h1>
        <p className="mt-3 text-teal-100">This development environment cannot dispatch emergency help.</p>
      </div>
      <div className="px-6 sm:px-10" aria-live="polite">
        {rows.map(({icon: Icon, label, value}) => <div key={label} className="flex items-center gap-3 border-b py-6">
          <Icon size={20} aria-hidden className="shrink-0 text-slate-500"/>
          <span className="font-medium">{label}</span>
          <span className={value === "Ready" ? "ml-auto text-sm font-semibold text-primary" : "ml-auto text-sm text-amber-800"}>{value}</span>
        </div>)}
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-4 p-6 sm:px-10">
        <small className="text-slate-600">{time && "Last checked " + time}</small>
        <Button onClick={check} disabled={status[0] === "Checking"}><RefreshCw size={16}/>Check again</Button>
      </footer>
    </section>
  </main>;
}
