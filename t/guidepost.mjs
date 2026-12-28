// Guide posting (server/guidepost) with a stand-in Discord. Run: node --experimental-strip-types t/guidepost.mjs
import assert from 'node:assert/strict';
let handler; const env={SUPABASE_URL:'https://sb.test',SUPABASE_SECRET_KEYS:'{"default":"sb_secret_x"}'};
globalThis.Deno={env:{get:k=>env[k]},serve:h=>{handler=h}};
const S='s'.repeat(40); let kv={guidepost:{secret:S},dcapp:{tok:'T0K'}}, calls=[], THREADS={}, MSGS={}, n=100, breakAt=null, flags=0;
globalThis.fetch=async(u,i={})=>{ u=String(u); const J=(v,s=200)=>new Response(JSON.stringify(v),{status:s});
  if(u.startsWith('https://sb.test')){ assert.equal(i.headers.apikey,'sb_secret_x'); if(i.method==='POST'&&u.includes('/rpc/guidepost_done')){const b=JSON.parse(i.body);await new Promise(r=>setTimeout(r,Math.random()*5));((kv.guidepost.done||={}))[b.gid]=JSON.parse(JSON.stringify(b.rw));return new Response(null,{status:204});} if(i.method==='POST'){const b=JSON.parse(i.body);kv[b.k]=b.v;return new Response('',{status:201});} const k=/k=eq\.(\w+)/.exec(u)[1]; return J(kv[k]?[{v:JSON.parse(JSON.stringify(kv[k]))}]:[]); }
  if(u.startsWith('https://raw')) return new Response(new Uint8Array(5000));
  assert.equal(i.headers.authorization,'Bot T0K'); const p=u.replace('https://discord.com/api/v10','');
  if(p==='/users/@me') return J({id:'me'}); if(/roles$/.test(p)) return J([{id:/guilds.(\d+)/.exec(p)[1],permissions:String((1n<<10n)|(1n<<11n)|(1n<<15n))},{id:'r1',permissions:String(1n<<38n)}]); if(/members/.test(p)) return J({roles:['r1']});
  if(!i.method&&p.includes('1580358642090246424')) return J({permission_overwrites:[],name:'r4-guides',type:0,flags:0});
  if(!i.method&&/\/messages\?limit=/.test(p)) return J(MSGS[p.split('/')[2]]||[]);
  if(!i.method&&THREADS[p.split('/')[2]]) return J({id:p.split('/')[2],parent_id:THREADS[p.split('/')[2]],type:11});
  if(!i.method) return J({permission_overwrites:p.includes('1567650249344819250')?[{id:'1558865238336737450',allow:'0',deny:'2048'}]:[],name:'guides',type:15,flags,available_tags:[{id:'7',name:'Events'}]});
  const b=i.body instanceof FormData?{file:i.body.get('files[0]').name,size:i.body.get('files[0]').size,...JSON.parse(i.body.get('payload_json'))}:i.body?JSON.parse(i.body):{};
  if(breakAt&&breakAt(p,b)) return J({message:'Missing Access'},403);
  calls.push([p,b,i.method]); return J({id:String(++n)}); };
const m=await import('../server/guidepost/index.ts');
const go=async(b,k=S)=>{const r=await handler(new Request('https://x/',{method:'POST',headers:{'x-guidepost':k},body:JSON.stringify(b)}));return [r.status,await r.json()]};
const G={id:'strange-bazaar',title:'🪙 Strange Bazaar',img:`https://raw.githubusercontent.com/blueberryj4m/blues-hq/${'a'.repeat(40)}/guides/strange-bazaar.jpg`,text:'line 1\nline 2',tag:'events'};
assert.equal(m.smallCaps('🗺️ NEW・Caravan  Boarding・System'),'ɴᴇᴡ ᴄᴀʀᴀᴠᴀɴ ʙᴏᴀʀᴅɪɴɢ ꜱʏꜱᴛᴇᴍ');
assert.equal(m.smallCaps("Alliance Duel day 1: quiz x"),'ᴀʟʟɪᴀɴᴄᴇ ᴅᴜᴇʟ ᴅᴀʏ 1: ǫᴜɪᴢ x');
assert.equal((await go(G,'bad'))[0],401); assert.equal(calls.length,0);
let r=await go({dry:true,tag:'Events'}); assert.equal(calls.length,0); assert.equal(r[1]['376'].tag,'Events'); assert.deepEqual([r[1]['376'].ok,r[1]['376'].cant,r[1]['402'].ok,r[1]['402'].cant],[true,[],false,['post']]);
const PT=[{id:1,name:'EVENTS'},{id:2,name:'SQUAD'}]; assert.equal(m.pickTag(PT,'Squad Development').id,2); assert.equal(m.pickTag(PT,['KvK','Events']).id,1); assert.equal(m.pickTag(PT,'Development'),undefined);
assert.equal((await go({...G,img:'https://evil.test/x.jpg'}))[0],400);
// PRSM fails on the picture: DEN still finishes, then a second call only fills in what's missing
let deny=null; breakAt=(p,b)=>b.file&&calls.filter(c=>c[1].file).length===1;
r=await go(G); assert.ok(r[1]['376'].ok, JSON.stringify(r)); assert.ok(!r[1]['402'].ok); 
assert.deepEqual(calls.map(c=>c[1].name||c[1].file||c[1].content),['ꜱᴛʀᴀɴɢᴇ ʙᴀᴢᴀᴀʀ','strange-bazaar.jpg','line 1\nline 2','ꜱᴛʀᴀɴɢᴇ ʙᴀᴢᴀᴀʀ']);
assert.equal(calls[0][1].message.content,'↓'); assert.deepEqual(calls[0][1].applied_tags,['7']); assert.equal(calls[1][1].size,5000);
assert.ok(calls[0][0].includes('1555198826061631528')); assert.ok(calls[3][0].includes('1567650249344819250'));
breakAt=null; r=await go(G); assert.ok(r[1]['402'].ok); assert.equal(calls.length,6); assert.deepEqual(calls.slice(4).map(c=>c[1].file||c[1].content),['strange-bazaar.jpg','line 1\nline 2']);
r=await go(G); assert.equal(calls.length,6); 
r=await go({...G,id:'no-text',text:undefined}); assert.ok(r[1]['376'].ok&&r[1]['402'].ok); assert.deepEqual(calls.splice(6).map(c=>c[1].name||c[1].file||c[1].content),['ꜱᴛʀᴀɴɢᴇ ʙᴀᴢᴀᴀʀ','no-text.jpg','ꜱᴛʀᴀɴɢᴇ ʙᴀᴢᴀᴀʀ','no-text.jpg']);
flags=16; r=await go({...G,id:'x-1',tag:'nope'}); assert.ok(/needs one of its tags/.test(r[1]['376'].err)); assert.equal(calls.length,6);
// leaders' guides (Blue, 25 Dec): lead:true goes to the R4 guides channels, never the public forums. DEN's is a text channel here
// (title + ↓ in one message, picture under it), PRSM's a forum (thread like the public ones). Same id as a public guide is a separate post.
flags=0; calls.length=0; const L={...G,id:'canyon-lanes',title:'Canyon Lanes',text:undefined,tag:'R4s',lead:true};
r=await go({dry:true,lead:true}); assert.equal(r[1]['376'].forum,false); assert.equal(r[1]['402'].forum,true); assert.equal(calls.length,0);
r=await go(L); assert.ok(r[1]['376'].ok&&r[1]['402'].ok,JSON.stringify(r));
assert.deepEqual(calls.map(c=>[c[0].replace(/\/\d+\//,'/#/'),c[1].content||c[1].name||c[1].file]),[['/channels/1580358642090246424/messages','ᴄᴀɴʏᴏɴ ʟᴀɴᴇꜱ\n↓'],['/channels/1580358642090246424/messages','canyon-lanes.jpg'],['/channels/1580214319998697502/threads','ᴄᴀɴʏᴏɴ ʟᴀɴᴇꜱ'],['/channels/#/messages','canyon-lanes.jpg']].map(([a,b])=>[a.replace(/\/\d+\//,'/#/'),b]));
assert.ok(!calls.some(c=>/1555198826061631528|1567650249344819250/.test(c[0])),'nothing in the public forums');
assert.match(r[1]['376'].link,/1555190923678187582\/1580358642090246424\/\d+$/); assert.ok(kv.guidepost.done['canyon-lanes']['r4-376']&&!kv.guidepost.done['canyon-lanes']['376']);
const nL=calls.length; r=await go(L); assert.equal(calls.length,nL,'a second call posts nothing');
// an updated guide (Blue, 25 Dec): replace:true with a new picture swaps it into the picture message already posted, nothing new is posted
const pics=['376','402'].map(x=>kv.guidepost.done['strange-bazaar'][x].pic), U={...G,img:G.img.replace('a'.repeat(40),'b'.repeat(40)),replace:true}; calls.length=0;
r=await go(U); assert.ok(r[1]['376'].ok&&r[1]['402'].ok,JSON.stringify(r));
assert.deepEqual(calls.map(c=>[c[2],c[0].split('/').slice(-2).join('/'),c[1].file,c[1].attachments.length]),pics.map(id=>['PATCH','messages/'+id,'strange-bazaar.jpg',1]));
assert.equal(kv.guidepost.done['strange-bazaar']['376'].img,U.img); r=await go(U); assert.equal(calls.length,2,'the same update twice swaps once');
r=await go({...G,img:U.img}); assert.equal(calls.length,2,'without replace an old guide is left alone');
calls.length=0; r=await go({...U,id:'brand-new'}); assert.deepEqual(calls.map(c=>c[2]),['POST','POST','POST','POST','POST','POST'],'replace on a guide that was never posted just posts it');
// two-page guides (25 Dec, "PAGE 2 OF 2"): img2 goes in its own message right under page 1; replace swaps only the page that changed
const P2=G.img.replace('strange-bazaar.jpg','two-page-2.jpg'), T={...G,id:'two-page',img:G.img.replace('strange-bazaar','two-page'),img2:P2,text:undefined};
assert.equal((await go({...T,img2:'https://evil.test/x.jpg'}))[0],400); assert.equal((await go({...T,img2:T.img}))[0],400);
calls.length=0; r=await go(T); assert.ok(r[1]['376'].ok&&r[1]['402'].ok,JSON.stringify(r));
assert.deepEqual(calls.map(c=>c[1].name||c[1].file),['ꜱᴛʀᴀɴɢᴇ ʙᴀᴢᴀᴀʀ','two-page.jpg','two-page-2.jpg','ꜱᴛʀᴀɴɢᴇ ʙᴀᴢᴀᴀʀ','two-page.jpg','two-page-2.jpg']);
const st2=kv.guidepost.done['two-page']['402']; assert.ok(st2.pic&&st2.pic2&&st2.img2===P2);
calls.length=0; r=await go({...T,img2:P2.replace('a'.repeat(40),'c'.repeat(40)),replace:true});
assert.deepEqual(calls.map(c=>[c[2],c[0].split('/').pop(),c[1].file]),[['PATCH',kv.guidepost.done['two-page']['376'].pic2,'two-page-2.jpg'],['PATCH',st2.pic2,'two-page-2.jpg']]);
calls.length=0; r=await go({...T,id:'strange-bazaar',img:U.img,replace:true}); assert.deepEqual(calls.map(c=>[c[2],c[1].file]),[['POST','strange-bazaar-2.jpg'],['POST','strange-bazaar-2.jpg']],'a page 2 added later goes under the posted page 1');
assert.ok(calls.every(c=>JSON.stringify((c[1].message||c[1]).allowed_mentions)==='{"parse":[]}')); console.log('ok',r[1]['376']);
// 27 Dec: 19 guides sent together wiped each other's rows (each save wrote the whole store). Saves now keep the other guides' rows.
calls.length=0; const C=(x,ii)=>({...G,id:'conc-'+x,text:undefined,img:G.img.replace('strange-bazaar','conc-'+x)});
r=await Promise.all(['a','b','c','d'].map(C).map(b=>go(b))); assert.ok(r.every(x=>x[1]['376'].ok&&x[1]['402'].ok),JSON.stringify(r));
assert.deepEqual(['a','b','c','d'].map(x=>!!(kv.guidepost.done['conc-'+x]['376'].pic&&kv.guidepost.done['conc-'+x]['402'].pic)),[true,true,true,true],'every guide sent at once keeps its row');
assert.equal(calls.length,16); r=await Promise.all(['a','b','c','d'].map(C).map(b=>go(b))); assert.equal(calls.length,16,'sending them again posts nothing');
// adopt: a lost row is written back from the posts already in the thread (pictures in order), nothing is posted
calls.length=0; THREADS['1586595496212963440']='1555198826061631528'; THREADS['1586595509059977258']='1567650249344819250';
MSGS['1586595496212963440']=[{id:'1586595500000000002',author:{id:'me'},attachments:[{}]},{id:'1586595500000000001',author:{id:'me'},attachments:[{}]},{id:'1586595496212963440',author:{id:'me'},attachments:[]}];
MSGS['1586595509059977258']=[{id:'1586595510000000009',author:{id:'me'},attachments:[{}]},{id:'1586595510000000008',author:{id:'someone'},attachments:[{}]},{id:'1586595510000000007',author:{id:'me'},attachments:[{}]}];
const A={...G,id:'smart-spending',text:undefined,img:G.img.replace('strange-bazaar','smart-spending'),img2:G.img.replace('strange-bazaar.jpg','smart-spending-2.jpg')};
r=await go({...A,adopt:{'376':'1586595496212963440','402':'1586595509059977258'}}); assert.ok(r[1]['376'].adopted&&r[1]['402'].adopted,JSON.stringify(r)); assert.equal(calls.length,0);
const sa=kv.guidepost.done['smart-spending']; assert.deepEqual([sa['376'].th,sa['376'].pic,sa['376'].pic2,sa['402'].pic,sa['402'].pic2,sa['402'].img2],['1586595496212963440','1586595500000000001','1586595500000000002','1586595510000000007','1586595510000000009',A.img2]);
r=await go(A); assert.equal(calls.length,0,'after adopt a normal send posts nothing');
r=await go({...A,id:'not-there',adopt:{'376':'1586595496212963440'}}); assert.ok(r[1]['376'].ok,'adopt reads that thread'); assert.ok(!r[1]['402'].ok&&/thread id/.test(r[1]['402'].err));
r=await go({...A,id:'wrong-forum',adopt:{'376':'1586595509059977258'}}); assert.ok(/not in this forum/.test(r[1]['376'].err)); assert.equal(calls.length,0);
console.log('ok adopt + saves', sa['402']);
// remove: a moved guide's public post comes down only when nobody else wrote in it; its row is forgotten, other rows stay
calls.length=0; THREADS['1585889159397113936']='1555198826061631528'; THREADS['1585889169127768235']='1567650249344819250';
kv.guidepost.done['alliance-research']={'376':{th:'1585889159397113936',pic:'1585889164354916498'},'402':{th:'1585889169127768235',pic:'1585889175377281065'},'r4-376':{th:'9',pic:'10'}};
MSGS['1585889159397113936']=[{id:'1585889164354916498',author:{id:'me'},attachments:[{}]},{id:'1585889159397113936',author:{id:'me'},attachments:[]}];
MSGS['1585889169127768235']=[{id:'1585889199999999999',author:{id:'someone'},attachments:[]},{id:'1585889175377281065',author:{id:'me'},attachments:[{}]}];
r=await go({id:'alliance-research',remove:true}); assert.ok(r[1]['376'].removed,JSON.stringify(r)); assert.ok(!r[1]['402'].ok&&/1 messages from others/.test(r[1]['402'].err),JSON.stringify(r));
assert.deepEqual(calls.map(c=>[c[0],c[2]]),[['/channels/1585889159397113936','DELETE']]);
assert.deepEqual(Object.keys(kv.guidepost.done['alliance-research']).sort(),['402','r4-376']);
r=await go({id:'alliance-research',remove:true,to:['376']}); assert.equal(r[1]['376'].removed,false); assert.equal(calls.length,1,'nothing left to remove');
kv.guidepost.done['wrong']={'376':{th:'1585889169127768235',pic:'1'}}; r=await go({id:'wrong',remove:true,to:['376']}); assert.ok(/not in this forum/.test(r[1]['376'].err)); assert.equal(calls.length,1);
console.log('ok remove');
// 28 Dec: a guide sent with "to" stays on those servers for good (a DEN-only guide; its Blue's Clues version is PRSM-only)
calls.length=0; breakAt=null; const Z={id:'den-rally-guide',title:'DEN rally guide',img:`https://raw.githubusercontent.com/blueberryj4m/blues-hq/${'b'.repeat(40)}/guides/den-rally-guide.png`,tag:'Events',to:['376']};
r=await go(Z); assert.ok(r[1]['376'].ok,JSON.stringify(r)); assert.equal(r[1]['402'],undefined); assert.deepEqual(kv.guidepost.done['den-rally-guide'].only,['376']);
const posted=calls.length; assert.ok(posted>=2 && calls.every(c=>!c[0].includes('1567650249344819250')),'nothing went to PRSM');
r=await go({...Z,to:undefined}); assert.equal(r[1]['402'],undefined,'run again without to: still DEN only'); assert.equal(calls.length,posted,'nothing posted twice');
r=await go({...Z,to:['402'],replace:true,img:Z.img.replace('den-rally-guide.png','den-rally-guide-v2.png')}); assert.equal(r[1]['402'],undefined,'to cannot widen it later');
assert.ok(r[1]['376'].ok); assert.equal(calls.length,posted+1); assert.equal(calls[calls.length-1][2],'PATCH','replace swaps DEN’s picture only');
console.log('ok only');
