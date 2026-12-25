"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Activity, Menu, X } from "lucide-react";
import { refresh } from "@/lib/api";

const links=[["How it works","#walkthrough"],["Roles","#roles"],["Features","#features"],["System status","/status"]];

export default function Header(){
  const [open,setOpen]=useState(false);
  const button=useRef<HTMLButtonElement>(null);
  const router=useRouter();
  useEffect(()=>{
    let active=true;
    refresh().then(({user})=>{
      if(active) router.replace("/"+user.role);
    }).catch(()=>{ /* The public page remains usable without a session or API. */ });
    return ()=>{active=false;};
  },[router]);
  const navigation=links.map(([name,url])=><Link key={name} href={url} onClick={()=>setOpen(false)} className="py-3 hover:text-primary hover:underline">{name}</Link>);
  return <header className="bg-white" onKeyDown={e=>{
    if(open && e.key==="Escape"){setOpen(false);button.current?.focus();}
  }}>
    <nav aria-label="Main navigation" className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-5 py-4 sm:px-9">
      <Link href="/" className="flex items-center gap-2 text-xl font-bold tracking-tight sm:text-2xl"><Activity aria-hidden className="rounded-xl bg-primary p-1.5 text-white" size={36}/>ResQNet</Link>
      <div className="hidden items-center gap-8 text-sm font-semibold lg:flex">{navigation}</div>
      <div className="flex items-center gap-2 sm:gap-4">
        <Link href="/login" className="rounded-full border border-teal-900/30 px-4 py-2.5 text-sm font-semibold text-primary hover:bg-teal-50">Sign in</Link>
        <button ref={button} type="button" className="p-2 lg:hidden" aria-label={open?"Close menu":"Open menu"} aria-expanded={open} aria-controls="mobile-links" onClick={()=>setOpen(!open)}>
          {open?<X/>:<Menu/>}
        </button>
      </div>
    </nav>
    <nav id="mobile-links" aria-label="Mobile navigation" className={open?"flex flex-col border-t px-6 py-2 font-semibold lg:hidden":"hidden"}>{navigation}</nav>
  </header>;
}
