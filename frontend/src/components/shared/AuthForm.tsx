"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import axios from "axios";
import { Activity, ArrowRight, Eye, EyeOff, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api, signIn } from "@/lib/api";

function schema(signup:boolean) {
  return z.object({
    display_name: z.string().trim().max(80).refine(v => !signup || !!v, "Enter your name."),
    email: z.string().trim().email("Enter a valid email address."),
    password: z.string().min(12, "Use at least 12 characters.").refine(
      v => !!v.trim() && !v.includes("\0") && new TextEncoder().encode(v).length <= 72,
      "Use a nonblank password of up to 72 bytes."),
  });
}

export default function AuthForm({signup,staff}:{signup:boolean;staff?:"Volunteer"|"Admin"}) {
  const volunteer = staff==="Volunteer";
  const [submitted,setSubmitted]=useState(false);
  const router = useRouter();
  const [visible, show] = useState(false);
  const [message, setMessage] = useState("");
  const {register, handleSubmit, formState:{errors,isSubmitting}} = useForm({
    resolver:zodResolver(schema(signup)), defaultValues:{display_name:"",email:"",password:""}
  });
  const submit = handleSubmit(async fields => {
    setMessage("");
    let created = false;
    try {
      if (signup && volunteer) {
        await api.post("/auth/volunteer",fields);
        setSubmitted(true);
        return;
      }
      if (signup) {
        await api.post("/auth/register", fields);
        created = true;
      }
      const role = await signIn(fields.email, fields.password);
      router.replace("/" + role);
    } catch (error) {
      setMessage(created ? "Account created. Please sign in." :
        (axios.isAxiosError(error) && error.response?.data?.message) ||
        "Could not reach ResQNet. Please try again.");
    }
  });
  return <main className="grid min-h-screen lg:grid-cols-[45%_55%]">
    <aside className="banner flex flex-col justify-between gap-10 p-7 text-white lg:p-16">
      <Link href="/" className="flex items-center gap-3 text-2xl font-bold"><Activity size={32}/>ResQNet</Link>
      <div className="hidden max-w-md lg:block">
        <MapPin aria-hidden className="mb-6 text-teal-200" size={38}/>
        <h2 className="text-5xl font-semibold leading-tight tracking-tight">Coordinate a response, together.</h2>
        <p className="mt-6 text-lg leading-relaxed text-teal-100">Citizens, volunteers and the admin share one place to follow a report from submission to resolution.</p>
      </div>
      <p className="text-sm text-teal-100">Local demo · Use fictional information only. No emergency help will be dispatched.</p>
    </aside>
    <section className="flex items-center justify-center bg-white px-6 py-10">
      <div className="w-full max-w-sm">
        {submitted ? <div role="status">
          <h1 className="text-3xl font-bold">Application submitted</h1>
          <p className="my-5">Your account is awaiting admin approval. Sign in to check the decision.</p>
          <Link href="/volunteer/login" className="font-semibold text-primary underline">Volunteer sign in</Link>
        </div> : <>
        <h1 className="text-3xl font-bold tracking-tight">{signup ? volunteer ? "Apply as a volunteer" : "Create a citizen account" : staff ? staff+" sign in" : "Sign in to ResQNet"}</h1>
        <p className="mb-8 mt-3 text-slate-600">{volunteer ? "Volunteer access requires admin approval." : signup ? "Report incidents and track updates." : staff ? "For the ResQNet owner only." : "Use your account to open your workspace."}</p>
        <form onSubmit={submit} noValidate className="space-y-5">
          {(["display_name","email","password"] as const).map(key => {
            if (key === "display_name" && !signup) return null;
            const password = key === "password";
            return <div key={key}>
              <label htmlFor={key} className="text-sm font-semibold">{password ? "Password" : key === "email" ? "Email address" : "Full name"}</label>
              <div className="relative mt-2">
                <input id={key} {...register(key)} required aria-invalid={!!errors[key]} aria-describedby={key+"-help"}
                  autoComplete={password ? signup ? "new-password" : "current-password" : key === "email" ? "email" : "name"}
                  type={password && !visible ? "password" : key === "email" ? "email" : "text"}
                  className="w-full rounded-lg border border-slate-300 py-3 pl-3 pr-12 focus:outline-teal-700"/>
                {password && <button type="button" onClick={() => show(!visible)} aria-label={visible ? "Hide password" : "Show password"} className="absolute inset-y-0 right-0 px-4 text-slate-600">{visible ? <EyeOff size={18}/> : <Eye size={18}/>}</button>}
              </div>
              <p id={key+"-help"} className={errors[key] ? "mt-1 text-sm text-red-700" : "mt-1 text-sm text-slate-600"}>{errors[key]?.message || (password && signup && "At least 12 characters, up to 72 bytes.")}</p>
            </div>;
          })}
          {message && <p role="alert" className="text-sm text-red-700">{message}</p>}
          <Button className="w-full" disabled={isSubmitting}>{isSubmitting ? "Please wait…" : signup && volunteer ? "Submit application" : signup ? "Create account" : "Sign in"}<ArrowRight size={18}/></Button>
        </form>
        {!staff && <p className="mt-6 text-center text-sm">{signup ? "Already registered? " : "New to ResQNet? "}<Link className="font-semibold text-primary underline" href={signup ? "/login" : "/signup"}>{signup ? "Sign in" : "Create a citizen account"}</Link></p>}
        {staff!=="Admin" && <Link className="mt-5 block text-center text-sm font-semibold text-primary underline"
          href={volunteer && signup ? "/volunteer/login" : "/volunteer/signup"}>
          {volunteer && signup ? "Volunteer sign in" : "Apply as a volunteer"}
        </Link>}
        </>}
        <Link href="/status" className="mt-10 block text-center text-sm text-slate-500 underline">System status</Link>
      </div>
    </section>
  </main>;
}
