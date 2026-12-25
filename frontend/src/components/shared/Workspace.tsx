"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { type Role, workspace, signOut } from "@/lib/api";

const labels = {citizen:"Citizen", volunteer:"Volunteer", operations:"Operations Center"};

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
        setUser(undefined);
        const status = axios.isAxiosError(e) && e.response?.status;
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

  return <main className="mx-auto max-w-3xl p-6 sm:py-16">
    <header className="mb-10 flex items-center gap-3 text-2xl font-bold"><Activity className="text-primary"/>ResQNet
      <Button className="ml-auto" onClick={exit}>Sign out</Button>
    </header>
    <section className="rounded-2xl bg-white p-8 shadow-sm" aria-live="polite">
      {user && <>
        <p className="font-semibold text-primary">{labels[user.role]} workspace</p>
        <h1 className="my-4 text-3xl font-semibold">Welcome, {user.display_name}</h1>
        <p className="break-all">Signed in as {user.email}</p>
      </>}
      {message || (!user && "Checking access…")}
    </section>
    <p className="mt-6 text-sm">Local demo · Dashboard tools are still in development. No emergency help can be dispatched.</p>
  </main>;
}
