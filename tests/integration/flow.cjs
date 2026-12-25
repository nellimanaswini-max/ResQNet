const {chromium}=require("playwright-core");
(async()=>{
const tag=process.argv[2],browser=await chromium.launch({channel:"msedge"});
const login=async role=>{
 const page=await browser.newPage({viewport:{width:role==="operations"?1280:390,height:880}});
 page.setDefaultTimeout(20000);
 await page.goto("http://localhost:3000/login",{waitUntil:"networkidle"});
 await page.locator("#email").fill(role+"-"+tag+"@example.com");
 await page.locator("#password").fill(process.env.DEMO_PW);

 await page.keyboard.press("Tab");
 const toggle=page.getByRole("button",{name:"Show password"});
 if(!await toggle.evaluate(el=>el===document.activeElement))throw Error("Password tab order");
 await page.keyboard.press("Tab");
 if(!await page.getByRole("button",{name:"Sign in",exact:true}).evaluate(el=>el===document.activeElement))throw Error("Submit tab order");
 await page.keyboard.press("Enter");
 await page.waitForURL("**/"+role.split("-")[0]);
 return page;
};
const click=(page,name)=>page.getByRole("button",{name,exact:true}).click();
try {
 const [o,v,c,w]=await Promise.all(["operations","volunteer","citizen","volunteer-second"].map(login));
 await click(v,"Go on duty");
 await v.getByText("On duty",{exact:true}).waitFor();
 await click(c,"Report an incident");
 await c.getByLabel("Incident type").selectOption("flood");
 await c.getByLabel("What happened?").fill("Demo flooded road "+tag);
 await c.getByLabel("Location or landmark").fill(tag);
 await c.getByLabel("Latitude").fill("17");
 await c.getByLabel("Longitude").fill("78");

 let firstKey;
 await c.route("**/api/v1/incidents",async route=>{
   if(route.request().method()!=="POST")return route.continue();
   const key=route.request().headers()["idempotency-key"];
   if(!key || (firstKey && key!==firstKey))throw Error("Invalid retry key");
   if(firstKey)return route.continue();
   const response=await route.fetch();
   if(!response.ok())throw Error("Initial save failed");
   firstKey=key;
   await route.abort();
 });
 await click(c,"Submit demo report");
 await c.getByText(/Save not confirmed/).waitFor();
 await click(c,"Submit demo report");
 await c.getByText(/Demo report saved/).waitFor();
 const card=p=>p.locator("article").filter({hasText:tag});
 for(const person of [v,w]){
   await card(person).getByRole("button",{name:"I can help"}).click();
   await card(person).getByRole("button",{name:"Confirm help"}).click();
   await person.getByRole("button",{name:"Start work"}).waitFor();
 }
 await v.getByText("2 helping now").waitFor();
 await c.locator("summary").click();
 await v.getByLabel("Share an update").fill("Demo supplies delivered");
 await click(v,"Post update");
 await w.getByText(/Volunteer update.*Demo supplies delivered/).waitFor();
 await c.locator("details").getByText(/Volunteer update.*Demo supplies delivered/).waitFor();
 await click(v,"Start work");
 await click(v,"Complete task");
 await v.getByText("Waiting for citizen confirmation").waitFor();
 await w.context().setOffline(true);
 await click(c,"Help received");
 await click(c,"Confirm closure");
 await c.locator("summary").getByText("Resolved",{exact:true}).waitFor();
 await w.context().setOffline(false);
 await w.reload();
 await w.getByText("No active assignment.").waitFor();
 await v.getByText("Closed by citizen").waitFor();
 if(await c.getByText(/Demo internal reason/).count())throw Error("private note");
 for(const p of [o,v,c,w])if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error("overflow");
 if(await c.locator("summary").count()!==1)throw Error("Duplicate report");
 await c.goto("http://localhost:3000/operations");
 await c.getByText("Your account cannot access this workspace.").waitFor();
 console.log("Three-role flow passed");
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
