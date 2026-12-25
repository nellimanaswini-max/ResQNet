import Link from "next/link";
import { Activity, ArrowRight, ArrowUpRight, BellRing, Boxes, CircleHelp, House, MapPinned, RadioTower, Users } from "lucide-react";
import Header from "@/components/public/Header";
import Walkthrough from "@/components/public/Walkthrough";

export const metadata={
  title:"ResQNet | Disaster response demo",
  description:"Explore how citizens, volunteers and the admin coordinate a fictional emergency response."
};

const roles=[
  {title:"Citizens",icon:MapPinned,copy:"Report an incident, follow its progress and check which shelters have space.",link:"Create a citizen account",url:"/signup"},
  {title:"Volunteers",icon:Users,copy:"See new requests, join other volunteers nearby and share updates with the citizen.",link:"Volunteer sign in",url:"/volunteer/login"},
  {title:"Admin",icon:RadioTower,copy:"Review incoming reports, set priorities, assign volunteers and reserve supplies.",link:"Admin sign in",url:"/admin/login"},
];
const features=[
  {title:"Shelter availability",icon:House,copy:"See how many places are left and when staff last updated the count."},
  {title:"Supply tracking",icon:Boxes,copy:"Check stock by depot and distinguish reserved supplies from items still available."},
  {title:"Live updates",icon:BellRing,copy:"Follow changes in the dashboard and catch up on missed alerts after reconnecting."},
  {title:"Human review",icon:CircleHelp,copy:"Operators can use or override a local AI suggestion and record why they chose a priority."}
];

export default function Home(){
  return <div className="bg-white text-[#143a36]">
    <a href="#main" className="sr-only focus:not-sr-only">Skip to main content</a>
    <Header/>
    <main id="main">
      <section className="bg-[#093e3b] text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-12 sm:px-9 sm:py-16 lg:grid-cols-2 lg:gap-14 lg:py-20">
          <div>
            <p className="flex items-center gap-3 text-xs font-bold uppercase tracking-[.18em] text-[#a1eed5]"><span className="h-px w-9 bg-current"/>Disaster response demo</p>
            <h1 className="mt-6 text-[clamp(2.5rem,5vw,4.75rem)] font-semibold leading-[1.06] tracking-[-.045em]">From first report<br/>to <span className="text-[#9ceace]">resolution.</span></h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-teal-50/90">See how citizens, volunteers and the admin share updates, coordinate supplies and track a response together.</p>
            <div className="mt-8 flex flex-wrap items-center gap-4 sm:gap-7">
              <Link href="/signup" className="inline-flex items-center gap-3 rounded-full bg-[#a1eed5] px-6 py-3.5 font-semibold text-[#093e3b] hover:bg-white">Try the citizen demo<ArrowRight size={18}/></Link>
              <Link href="#roles" className="inline-flex items-center gap-2 py-3 font-semibold hover:underline">Explore roles<ArrowUpRight size={18}/></Link>
            </div>
            <p className="mt-7 max-w-sm border-l-2 border-[#ffbc89] pl-4 text-sm leading-relaxed text-teal-50">Use fictional information only. This demo cannot dispatch emergency help.</p>
          </div>
          <Walkthrough/>
        </div>
      </section>
      <section id="roles" className="mx-auto max-w-7xl scroll-mt-6 px-5 py-14 sm:px-9 sm:py-20">
        <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Choose your role</h2>
        <p className="mt-3 text-slate-600">Citizens can register here. Volunteers can apply for admin approval.</p>
        <div className="mt-9 grid gap-8 md:grid-cols-3">
          {roles.map(({title,icon:Icon,copy,link,url})=><article key={title} className="flex flex-col items-start border-t border-teal-900/20 pt-6">
            <Icon aria-hidden size={32} className="text-primary" strokeWidth={1.7}/>
            <h3 className="mt-5 text-2xl font-semibold tracking-tight">{title}</h3>
            <p className="mb-5 mt-2 max-w-sm leading-relaxed text-slate-600">{copy}</p>
            {title==="Volunteers" && <Link href="/volunteer/signup" className="py-2 font-semibold text-primary underline">Apply as a volunteer</Link>}
            <Link href={url} className="mt-auto inline-flex items-center gap-2 py-2 font-semibold text-primary hover:underline">{link}<ArrowRight size={17}/></Link>
          </article>)}
        </div>
      </section>
      <section id="features" className="bg-[#edf6f1]">
        <div className="mx-auto grid max-w-7xl gap-9 px-5 py-14 sm:px-9 sm:py-20 lg:grid-cols-[1fr_2fr]">
          <h2 className="max-w-sm text-3xl font-semibold tracking-tight sm:text-4xl">Tools for coordinating a response</h2>
          <div className="grid gap-9 sm:grid-cols-2">
            {features.map(({title,icon:Icon,copy})=><article key={title}>
              <h3 className="flex items-center gap-3 text-lg font-semibold"><Icon aria-hidden size={22} className="text-primary"/>{title}</h3>
              <p className="mt-2 leading-relaxed text-slate-600">{copy}</p>
            </article>)}
          </div>
        </div>
      </section>
    </main>
    <footer className="mx-auto flex max-w-7xl flex-wrap items-center gap-6 px-5 py-9 text-sm sm:px-9">
      <span className="mr-auto inline-flex items-center gap-2 text-xl font-bold"><Activity className="text-primary"/>ResQNet</span>
      <Link href="/status" className="hover:underline">System status</Link>
      <Link href="/login" className="hover:underline">Sign in</Link>
      <a href="#main" className="hover:underline">Back to top</a>
    </footer>
  </div>;
}
