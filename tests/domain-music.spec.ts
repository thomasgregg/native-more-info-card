import { measureView } from "./view-layout.ts";
import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";

const origin="http://127.0.0.1:8127";
const clientId=origin+"/";

test.use({deviceScaleFactor:2});

test("Music view with a simulated speaker",async({page,request})=>{
  test.setTimeout(150000);
  const user=await request.post(origin+"/api/onboarding/users",{data:{name:"Functional Lab",username:"native_info_lab",password:"isolated-test-only-password",client_id:clientId,language:"en"}});
  expect(user.ok()).toBeTruthy();
  const token=await request.post(origin+"/auth/token",{form:{grant_type:"authorization_code",code:(await user.json()).auth_code,client_id:clientId}});
  expect(token.ok()).toBeTruthy();
  const data=await token.json();
  const headers={Authorization:"Bearer "+data.access_token};
  await page.addInitScript(tokens=>localStorage.setItem("hassTokens",JSON.stringify(tokens)),{...data,hassUrl:origin,clientId,expires:Date.now()+data.expires_in*1000});
  const calls:any[]=[];
  page.on("websocket",ws=>ws.on("framesent",f=>{try{
    const msg=JSON.parse(String(f.payload));
    if(msg.type==="call_service")calls.push(msg);
  }catch{}}));
  await page.goto(origin+"/native-info-lab/lab");
  const card=page.locator("native-more-info-card").first();
  await expect(card.locator("ha-state-control-cover")).toBeVisible({timeout:25000});
  const pendingHttp=page.getByRole("dialog",{name:"Confirm new HTTP server configuration"});
  if(await pendingHttp.waitFor({state:"visible",timeout:3000}).then(()=>true,()=>false)){
    await page.getByRole("button",{name:"Confirm",exact:true}).click();
    await expect(pendingHttp).toBeHidden();
  }
  const getAll=async():Promise<any[]> => (await (await request.get(origin+"/api/states",{headers})).json());
  await expect.poll(async()=> (await getAll()).some(s=>s.entity_id.startsWith("humidifier.")&&s.state==="on"),{timeout:20000}).toBe(true);
  const all=await getAll();
  const getState=async(id:string)=> (await (await request.get(origin+"/api/states/"+id,{headers})).json());
    await page.setViewportSize({width:1420,height:1040});
    await page.emulateMedia({colorScheme:"light"});
    page.setDefaultTimeout(6000);
    await page.goto(origin+"/native-info-lab/music",{waitUntil:"domcontentloaded"});
    mkdirSync("ci-evidence",{recursive:true});
    const player = page.locator("more-info-media_player").first();
    const library = page.locator("ha-media-player-browse").first();
    const song = "Morning Ferry";
    const album = library.getByText("Acoustic mornings",{exact:true}).and(library.locator('.title')).first();
    const track = library.getByText("Morning Ferry · Harbour North",{exact:true}).and(library.locator('.title')).first();
    const capture = async (label:string) => {
      await page.mouse.move(2,2);
      await page.waitForTimeout(300);
      const boxes=await page.locator("native-more-info-card > ha-card").evaluateAll(els=>els.map(e=>{
        const {x,y,width,height}=e.getBoundingClientRect();
        return {x,y,width,height};
      }));
      console.log("Music view",label,JSON.stringify(boxes));
      if(boxes.length!==2) return;
      const x=Math.floor(Math.min(...boxes.map(b=>b.x)))-16;
      const y=Math.floor(Math.min(...boxes.map(b=>b.y)))-16;
      const width=Math.ceil(Math.max(...boxes.map(b=>b.x+b.width)))-x+16;
      const height=Math.ceil(Math.max(...boxes.map(b=>b.y+b.height)))-y+16;
      await page.screenshot({path:"ci-evidence/music-"+label+".png",
        animations:"disabled",clip:{x,y,width,height}});
    };
    try {
      await expect(album).toBeVisible({timeout:18000});
      await expect(player.locator(".media-title")).toHaveText("First Light");
      const cover=player.locator("img.cover-image");
      const loadedCover=()=>cover.evaluate((img:HTMLImageElement)=>img.naturalWidth>0 ? img.src.split("/").pop() : "");
      await expect.poll(loadedCover).toBe("0.jpg");
      await capture("folders");
      await album.click({timeout:4000}).catch(()=>album.click({force:true}));
      await expect(track).toBeVisible();
      console.log("Opened the folder");
      await capture("tracks");
      console.log("Clicking track");
      await library.getByRole("listitem").filter({hasText:song}).first().click({timeout:6500});
      console.log("Clicked track");
      const kitchen = () => getState("media_player.kitchen_speaker");
      await expect.poll(async()=> (await kitchen()).attributes.media_title).toBe(song);
      console.log("Track confirmed by server");
      await expect(player.locator(".media-title")).toHaveText(song);
      await expect.poll(async()=> (await kitchen()).state).toBe("playing");
      await request.post(origin+"/api/services/media_player/media_seek",{headers,data:{
        entity_id:"media_player.kitchen_speaker",seek_position:83}});
      await expect.poll(async()=> (await kitchen()).attributes.media_position).toBe(83);
      console.log("Confirmed selection and seek");
      await page.waitForTimeout(900);
      await expect(player.locator(".media-artist")).toContainText("Harbour North");
      await expect.poll(loadedCover).toBe("2.jpg");
      await capture("playing");
      await player.locator(".center-control").first().click();
      await expect.poll(async()=> (await kitchen()).state).toBe("paused");
      await page.waitForTimeout(500);
      await capture("paused");
      await player.locator(".center-control").first().click();
      await expect.poll(async()=> (await kitchen()).state).toBe("playing");
      await library.getByRole("listitem").filter({hasText:"Window Seat"}).first().click();
      await expect(player.locator(".media-title")).toHaveText("Window Seat");
      await expect(player.locator(".media-artist")).toContainText("The Late Trains");
      await expect.poll(loadedCover).toBe("4.jpg");
      await expect.poll(async()=> (await kitchen()).attributes.media_duration).toBe(205);
      await page.waitForTimeout(600);
      await capture("window-seat");
      console.log("Verified artwork and artist changes for three different tracks");
      const last=library.getByText("Afterglow · Violet Hours",{exact:true}).and(library.locator('.title')).first();
      await library.hover();
      await page.mouse.wheel(0,1000);
      await expect(last).toBeInViewport();
      await page.locator("native-more-info-card ha-button").filter({hasText:"Back"}).last().click();
      await expect(library.getByText("Weekend drive",{exact:true}).and(library.locator('.title')).first()).toBeVisible();
      console.log("Music verified: browse, select, seek, pause, play, scroll and Back");
    } catch (error) {
      console.log("Music error", String(error));
      await capture("diagnostic").catch(()=>{});
      await page.screenshot({path:"ci-evidence/music-full.png",timeout:5000}).catch(()=>{});
      throw error;
    }
});
