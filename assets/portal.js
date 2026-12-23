'use strict';
(()=>{
const $=id=>document.getElementById(id);
const api='https://gahtmnzrihkuqfvboeqc.supabase.co/functions/v1/cargochain-driver-portal';
const version='CC-MVR-1';
const disclosure='CargoChain Logistics LLC may obtain a consumer report about you from a consumer reporting agency for employment purposes in connection with your driver application. The report may include your motor vehicle driving record.';
const authorization='I authorize CargoChain Logistics LLC to obtain my motor vehicle record for this application. This authorization is for one screening and does not authorize ongoing monitoring.';
const certification='I certify that I completed this application and that all entries are true and complete to the best of my knowledge.';

const packet=$('packet'), notice=$('notice');
let state={},link='',pin='',index=0,busy=false,idle;
const docs={license:'Driver license',medical:'Medical card',registration:'Truck registration',front:'Truck front',rear:'Truck rear',left:'Driver side',right:'Passenger side',inside:'Open cargo box',mvr:'Recent MVR (optional, issued within 30 days)',lease:'Signed lease agreement'};
const text=(key,label,attrs='')=>`<label>${label}<input name="${key}" required maxlength="200" ${attrs}></label>`;
const area=(key,label)=>`<label>${label}<textarea name="${key}" required rows="4" maxlength="3000"></textarea></label>`;
const pick=(key,label,options=['Yes','No'])=>`<label>${label}<select name="${key}" required><option value="">Select</option>${options.map(x=>'<option>'+x+'</option>').join('')}</select></label>`;
const num=(k,t)=>text(k,t,'type="number" min="0.1" step="0.1" max="500"');
function warn(message){notice.textContent=message;notice.focus()}
if(location.hash){$('link').value=location.href;history.replaceState(null,'',location.pathname)}
function closeSession(){link=pin='';packet.replaceChildren();$('access').reset();location.replace(location.pathname)}
$('exit').onclick=closeSession;
addEventListener('pagehide',()=>{link=pin='';packet.replaceChildren();$('access').reset()});
addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
function resetIdle(){if(link){clearTimeout(idle);idle=setTimeout(closeSession,20*60*1000)}}
for(const e of ['input','click'])addEventListener(e,resetIdle);
async function call(op,body={}){
  const res=await fetch(api,{method:'POST',cache:'no-store',credentials:'omit',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({op,link,pin,revision:state.revision,ref:state.ref,...body})});
  if(!res.ok)throw Error();
  state=await res.json();
}
async function run(fn){
  if(busy)return;
  busy=true;notice.textContent='Working…';
  document.querySelectorAll('button:not(#exit)').forEach(b=>b.disabled=true);
  try{await fn();notice.textContent=''}
  catch{warn(link&&state.ref?'Unable to confirm. Check the fields, file format and connection. Reopen the invitation to check saved uploads before trying again.':'Check the private link and code. After five incorrect attempts or 72 hours, ask recruiting for a fresh invitation.')}
  finally{busy=false;document.querySelectorAll('button').forEach(b=>b.disabled=false)}
}
$('access').onsubmit=e=>{
  e.preventDefault();run(async()=>{
    const u=new URL($('link').value.trim());
    if(u.origin!==location.origin||u.pathname!==location.pathname||!/^#[a-f0-9]{64}$/.test(u.hash))throw Error();
    link=u.hash.slice(1);pin=$('pin').value.trim().toLowerCase();
    await call('open');resetIdle();$('access').reset();$('access').hidden=true;$('exit').hidden=false;
    if(state.submitted)status();else setup();
  });
};
function fileFields(keys){
  return '<p>PDF, JPG or PNG up to 3 MB each. Each file saves immediately. Select a new file to replace it before submission.</p>'+keys.map(k=>
    `<label>${docs[k]}<input type="file" data-slot="${k}" accept="image/jpeg,image/png,application/pdf"><small id="saved-${k}">${state.slots.includes(k)?'Received':'Awaiting upload'}</small></label>`).join('');
}
document.addEventListener('change',e=>{
  const el=e.target,k=el.dataset.slot;
  if(!k||!el.files.length)return;
  const f=el.files[0];el.value='';
  if(f.size>3000000||f.size<16)return warn('Choose a file up to 3 MB.');
  if(busy)return warn('Wait for the current upload, then select this file again.');
  run(async()=>{
    const file=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(f)});
    await call('upload',{slot:k,file});$('saved-'+k).textContent='Received';
    if(k==='lease')status();
  });
});
function status(){
  packet.replaceChildren();packet.hidden=true;$('steps').replaceChildren();
  const q=state.quote,received=state.slots.includes('lease');
  $('status').hidden=false;
  $('status').innerHTML='<h2>Application received</h2><p>Our team will review your documents and contact you. This is not dispatch clearance.</p>'+
    (q?'<h3>Insurance estimate</h3><p id="estimate"></p>':'<p>We’ll contact you when there is an update.</p>')+
    (received?'<p>Signed lease received.</p>':q&&state.owner&&q.until>=new Date().toISOString().slice(0,10)?fileFields(['lease']):'');
  if(q)$('estimate').textContent='$'+q.monthly+' monthly · approximately $'+Number(q.weekly).toFixed(2)+' weekly. Quote valid through '+q.until+'. Confirm effective coverage with recruiting.';
}
let pages=[],required=[];
function setup(){
  const year=new Date().getFullYear();
  required=['license','medical',...(state.owner?['registration','front','rear','left','right','inside']:[])];
  pages=[
    ['About you','<p class="info">Allow 20 minutes. Uploaded files are saved. Text answers stay in this tab until you submit. Session closes after 20 minutes of inactivity. Leave Social Security numbers out of this form.</p>'+
      text('name','Full legal name')+text('birth','Date of birth','type="date"')+text('phone','Phone','type="tel"')+text('email','Email','type="email"')+area('addresses','Current and previous addresses with dates for the last 3 years')],
    ['Driving history',text('state','License state (two uppercase letters)','pattern="[A-Z]{2}"')+text('license','License number')+text('class','Class, endorsements and restrictions')+pick('history','At least three years of active license history?')+text('expiry','Expiration','type="date"')+
      area('otherLicenses','Other licenses and issuing states in the last 3 years, numbers and expiration dates, or none')+
      area('experience','Vehicles driven, years, mileage and routes')+area('employers','Employers in the last 3 years and earlier CDL driving employers back 10 years. Include addresses, dates, DOT testing and safety coverage, and reasons for leaving.')+
      area('accidents','Accidents in the last 3 years, dates, injuries and fatalities, or none')+area('violations','Traffic convictions and forfeitures in the last 3 years, excluding parking, or none')+area('suspensions','License denials, suspensions or revocations and circumstances, or none')],
    ...(state.owner?[['Your truck','<p>24–26 ft box trucks up to 10 model years old. No rentals. CargoChain charges 12% of line-haul plus mandatory factoring of 2.5% of the invoice. ELD and dashcam cost $41 weekly.</p>'+
      pick('ownership','Confirm this truck is not a rental',['Non-rental'])+text('year','Model year','type="number" min="'+(year-10)+'" max="'+(year+1)+'"')+text('truck','Truck make and model')+text('vin','VIN (17 uppercase characters)','pattern="[A-HJ-NPR-Z0-9]{17}"')+pick('box','Box length in feet',['24','26'])+pick('liftgate','Liftgate')+pick('pallet','Pallet jack')+
      '<h3>Measurements in inches</h3>'+num('doorWidth','Clear door width')+num('doorHeight','Clear door height')+num('insideLength','Usable interior length')+num('insideWidth','Interior width')+num('insideHeight','Interior height')+num('dock','Dock height')]]:[]),
    ['Documents',fileFields([...required,'mvr'])],
    ['Certification','<label><input required type="checkbox" name="certified"> '+certification+'</label>'+text('signature','Type your full legal name to sign the application')],
    ['Driving record disclosure','<p>'+disclosure+'</p><p>'+authorization+'</p><label><input required type="checkbox" name="authorized"> I agree to this authorization and sign electronically.</label>'+text('mvrSignature','Type your full legal name to sign this authorization')+'<small>'+version+' · To decline or discuss alternatives, close this session and contact recruiting.</small>']
  ];
  $('steps').innerHTML=pages.map(([title])=>'<li>'+title+'</li>').join('');
  packet.innerHTML=pages.map(([title,html])=>'<fieldset><h2 tabindex="-1">'+title+'</h2>'+html+'</fieldset>').join('')+'<button type="button" id="prev">Back</button><button id="next">Continue</button>';
  packet.hidden=false;$('prev').onclick=()=>show(index-1);show(0);
}
function show(i){
  index=i;notice.textContent='';
  [...packet.querySelectorAll('fieldset')].forEach((f,j)=>{f.disabled=f.hidden=j!==i;$('steps').children[j].toggleAttribute('aria-current',j===i)});
  $('prev').hidden=!i;$('next').textContent=i===pages.length-1?'Sign and submit':'Continue';
  packet.querySelector('fieldset:not([hidden]) h2').focus();
}
packet.addEventListener('input',e=>{
  if(!['authorized','mvrSignature'].includes(e.target.name)){
    packet.elements.authorized.checked=false;
    packet.elements.mvrSignature.value='';
  }
  if(!['authorized','mvrSignature','signature','certified'].includes(e.target.name)){
    packet.elements.certified.checked=false;
    packet.elements.signature.value='';
  }
});
packet.onsubmit=e=>{
  e.preventDefault();if(busy)return;
  const field=k=>packet.elements.namedItem(k).value.trim();
  if(pages[index][0]==='Documents'&&required.some(k=>!state.slots.includes(k)))return warn('Upload all required documents before continuing.');
  for(const k of ['signature','mvrSignature'])if(!packet.elements.namedItem(k).matches(':disabled')&&field(k)!==field('name'))return warn('Use the same full legal name as on the first step.');
  if(index<pages.length-1)return show(index+1);
  const data=Object.fromEntries([...packet.querySelectorAll('[name]')].map(el=>[el.name,el.value.trim()]));
  run(async()=>{await call('submit',{data,owner:state.owner,version,certified:packet.elements.certified.checked,authorized:packet.elements.authorized.checked});status()});
};
})();
