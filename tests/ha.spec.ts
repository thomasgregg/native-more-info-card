import { test, expect, type Page } from '@playwright/test';

const origin = process.env.HA_URL ?? 'http://127.0.0.1:8127';
if (origin !== 'http://127.0.0.1:8127') throw Error('HA tests only operate on the isolated loopback lab.');
const clientId = origin + '/';
let auth: Record<string, unknown>;

test.beforeAll(async ({request}) => {
  const onboarding = await request.get(origin+'/api/onboarding');
  expect(onboarding.ok(), 'Start a fresh isolated HA test instance').toBeTruthy();
  const steps: {step:string;done:boolean}[] = await onboarding.json();
  const user = await request.post(origin+'/api/onboarding/users',{data:{
    name:'Native Info Lab',username:'native_info_lab',password:'isolated-test-only-password',client_id:clientId,language:'en',
  }});
  expect(user.ok(), 'Create disposable lab user').toBeTruthy();
  const code=(await user.json()).auth_code;
  const token=await request.post(origin+'/auth/token',{form:{grant_type:'authorization_code',code,client_id:clientId}});
  expect(token.ok()).toBeTruthy();
  const data=await token.json();
  auth={...data,hassUrl:origin,clientId,expires:Date.now()+data.expires_in*1000};
  const headers={Authorization:'Bearer '+data.access_token};
  for (const [step,body] of [['core_config',{}],['analytics',{}],['integration',{client_id:clientId,redirect_uri:clientId}]] as const) {
    if (steps.find(value=>value.step===step)?.done) continue;
    const response=await request.post(origin+'/api/onboarding/'+step,{headers,data:body});
    expect(response.ok(),step).toBeTruthy();
  }
});

async function openDashboard(page: Page) {
  await page.addInitScript(tokens => localStorage.setItem('hassTokens',JSON.stringify(tokens)),auth);
  await page.goto(origin+'/native-info-lab/lab');
  await expect(page.locator('native-more-info-card')).toHaveCount(3,{timeout:25000});
  await expect(page.locator('native-more-info-card ha-more-info-info')).toHaveCount(3,{timeout:15000});
  await expect(page.locator('native-more-info-card ha-state-control-cover')).toHaveCount(3,{timeout:15000});
  // HA 2026.12 requires confirmation of the explicitly configured lab port.
  const pendingHttp=page.getByRole('dialog',{name:'Confirm new HTTP server configuration'});
  if(await pendingHttp.waitFor({state:'visible',timeout:3000}).then(()=>true,()=>false)){
    await page.getByRole('button',{name:'Confirm',exact:true}).click({timeout:5000});
    await expect(pendingHttp).toBeHidden();
  }
}
test('real HA: cold start, native controls, correct state and interaction',async ({page,request})=>{
  const errors: string[]=[];page.on('pageerror',err=>errors.push(err.message));
  // Capture structured rejections, which Chromium can report merely as 'Object'.
  await page.addInitScript(() => {
    window.addEventListener('unhandledrejection', event => {
      console.error('LAB_UNHANDLED_REJECTION', JSON.stringify(event.reason));
    });
  });
  const rejections: string[]=[];
  page.on('console',message=>{if(message.text().startsWith('LAB_UNHANDLED_REJECTION'))rejections.push(message.text());});
  const commands: Record<string,unknown>[]=[];
  const failedCommands: unknown[]=[];
  page.on('websocket', ws => {
    const sent=new Map<number,string>();
    ws.on('framesent',frame=>{try {const msg=JSON.parse(String(frame.payload));if(typeof msg.id==='number')sent.set(msg.id,msg.type);if(msg.type==='call_service'&&msg.domain==='cover')commands.push({service:msg.service,service_data:msg.service_data,target:msg.target});} catch { /* ignore non-JSON */ }});
    ws.on('framereceived',frame=>{try {const payload=JSON.parse(String(frame.payload));for(const msg of Array.isArray(payload)?payload:[payload])if(msg.type==='result'&&msg.success===false)failedCommands.push({type:sent.get(msg.id),error:msg.error});}catch { /* ignore non-JSON */ }});
  });
  await openDashboard(page);
  const headers={Authorization:'Bearer '+auth.access_token};
  const controls=page.locator('native-more-info-card ha-state-control-cover');
  const first=page.locator('native-more-info-card').first();
  const firstControl=await controls.first().elementHandle();
  const cards=page.locator('native-more-info-card');
  await expect(first.getByRole('heading',{name:'Lab Shutter',exact:true})).toHaveCount(0);
  await expect(cards.nth(1).getByRole('heading',{name:'Lab Gate',exact:true})).toBeVisible();
  await expect(cards.nth(2).getByRole('heading',{name:'Lab Shutter',exact:true})).toHaveCount(0);
  const initial=await request.get(origin+'/api/states/cover.lab_shutter',{headers});
  expect((await initial.json()).attributes.current_position).toBe(65);
  // First exercise an actual native button, then the native keyboard slider.
  await first.getByRole('button',{name:'Open cover',exact:true}).click();
  await expect.poll(async()=>{const r=await request.get(origin+'/api/states/cover.lab_shutter',{headers});return (await r.json()).attributes.current_position;},{timeout:10000}).toBe(100);
  expect(await controls.first().evaluate((el,old)=>el===old,firstControl)).toBeTruthy();
  expect(commands).toHaveLength(1);
  const slider=first.getByRole('slider',{name:'Position'});
  await expect(slider).toBeVisible();
  await slider.focus();
  await slider.press('Home');
  await expect.poll(async()=>{const r=await request.get(origin+'/api/states/cover.lab_shutter',{headers});return (await r.json()).attributes.current_position;},{timeout:10000,message:'Native keyboard command '+JSON.stringify(commands)}).toBe(0);
  expect(commands).toHaveLength(2);
  const gate=await request.get(origin+'/api/states/cover.lab_gate',{headers});
  expect((await gate.json()).attributes.current_position).toBe(25);
  for(const viewport of [{width:375,height:812},{width:1440,height:900}]){
    await page.setViewportSize(viewport);
    // Compare each native control against its containing card boundaries.
    await expect.poll(async()=>page.locator('native-more-info-card').evaluateAll(cards=>cards.every(card=>{
      const view=card.querySelector('ha-card'); if(!view)return false;
      const r=view.getBoundingClientRect();return r.width>0&&r.right<=window.innerWidth+2;
    }))).toBeTruthy();
  }
  expect({errors,rejections,failedCommands}).toEqual({errors:[],rejections:[],failedCommands:[]});
});
