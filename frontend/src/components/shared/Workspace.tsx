"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import CitizenDashboard from "@/components/citizen/CitizenDashboard";
import Volunteer from "@/components/staff/Volunteer";
import Operations from "@/components/staff/Operations";
import NotificationBell from "@/components/shared/NotificationBell";
import { Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { type Role, workspace, signOut } from "@/lib/api";


export default function Workspace({role}:{role:Role}) {
  const router = useRouter();
  const [user,setUser] = useState<Awaited<ReturnType<typeof workspace>>>();
  const [message,setMessage] = useState("");
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = await workspace(role);
        if (active) { setUser(data); setMessage(""); }
      } catch (e) {
        if (!active) return;
        const status = axios.isAxiosError(e) && e.response?.status;
        if (status === 401 || status === 403) setUser(undefined);
        if (status === 401) router.replace("/login");
        else setMessage(status === 403 ? "Your account cannot access this workspace." : "Unable to verify your session. Reload to retry.");
      }
    }
    void load();
    const timer = window.setInterval(load, 60000);
    window.addEventListener("focus",load);
    return () => {active = false; window.clearInterval(timer); window.removeEventListener("focus",load);};
  }, [role,router]);

  async function exit() {
    try { await signOut(); window.location.replace("/login"); }
    catch { setMessage("Sign out failed. Please retry."); }
  }

  if (user && role === "citizen") return <CitizenDashboard key={user.email} name={user.display_name} exit={exit} message={message}/>;
  return <main className="mx-auto max-w-6xl p-6 sm:py-16">
    <header className="mb-10 flex flex-wrap items-center gap-3 text-2xl font-bold"><Activity className="text-primary"/>ResQNet
      {user && <span className="hidden text-sm font-normal sm:block">{user.display_name}</span>}
      {user && <NotificationBell key={user.email}/>}
      <Button className="ml-auto" onClick={exit}>Sign out</Button>
    </header>
    {user ? (role==="operations" ? <Operations owner={user.owner} key={user.email}/> : <Volunteer key={user.email}/>)
      : <p role="status">{message || "Checking access…"}</p>}
    {user && message && <p role="alert">{message}</p>}
    <p className="mt-6 text-sm">Local demo · No emergency help can be dispatched.</p>
  </main>;
}
