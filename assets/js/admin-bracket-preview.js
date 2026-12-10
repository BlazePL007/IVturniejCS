(()=>{
 const $=s=>document.querySelector(s), db=window.supabase?.createClient(window.SUPABASE_URL,window.SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storage:window.localStorage}});
 let factorId=null,challengeId=null;
 const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const show=(id)=>{$('#loginPanel').classList.add('hidden');$('#mfaPanel').classList.add('hidden');$('#previewApp').classList.add('hidden');$(id).classList.remove('hidden')};
 function board(count){
  const rounds=count===8?['SF','FINAL']:count===32?['R16','QF','SF','FINAL']:['QF','SF','FINAL'];
  const labels={R16:'1/8 FINAŁU',QF:'ĆWIERĆFINAŁY',SF:'PÓŁFINAŁY',FINAL:'WIELKI FINAŁ'};
  const sizes={R16:8,QF:4,SF:2,FINAL:1};
  const source={R16:['Zwycięzca grupy','Drugie miejsce grupy'],QF:[count===12?'Zwycięzca grupy / awans z 3. miejsca':'Zwycięzca poprzedniej rundy','Zwycięzca poprzedniej rundy'],SF:['Zwycięzca ćwierćfinału','Zwycięzca ćwierćfinału'],FINAL:['Zwycięzca półfinału','Zwycięzca półfinału']};
  const cards=(round,side)=>Array.from({length:sizes[round]},(_,i)=>({round,index:i})).filter(x=>round==='FINAL'||(round==='SF'?x.index===(side==='left'?0:1):(side==='left'?x.index<Math.ceil(sizes[round]/2):x.index>=Math.ceil(sizes[round]/2))));
  const card=(round,index)=>`<article class="bracket-match"><small>${labels[round]} ${index+1}</small><div class="bracket-slot"><b>1</b><strong>${source[round][0]}</strong></div><div class="bracket-slot"><b>2</b><strong>${source[round][1]}</strong></div></article>`;
  const col=(round,side)=>`<section class="bracket-column bracket-${round.toLowerCase()} bracket-${side}"><h3>${labels[round]}</h3>${cards(round,side).map(x=>card(round,x.index)).join('')}</section>`;
  let html='';
  if(count===32) html+=col('R16','left');
  if(rounds.includes('QF')) html+=col('QF','left');
  if(rounds.includes('SF')) html+=col('SF','left');
  html+=`<section class="bracket-column bracket-final"><h3>WIELKI FINAŁ</h3>${card('FINAL',0)}<article class="bracket-match bracket-third"><small>MECZ O 3. MIEJSCE</small><div class="bracket-slot"><b>1</b><strong>Przegrany półfinału 1</strong></div><div class="bracket-slot"><b>2</b><strong>Przegrany półfinału 2</strong></div></article></section>`;
  if(rounds.includes('SF')) html+=col('SF','right');
  if(rounds.includes('QF')) html+=col('QF','right');
  if(count===32) html+=col('R16','right');
  $('#bracketBoard').innerHTML=html;
  if(count===12){$('#formatDescription').innerHTML='<div class="bracket-format-note"><div class="eyebrow">SCHEMAT FAZY PUCHAROWEJ · 12 DRUŻYN</div><p><strong>Lewa strona:</strong> A1 vs najlepsza zakwalifikowana drużyna z 3. miejsca grupy B lub C; C1 vs A2.</p><p><strong>Prawa strona:</strong> B1 vs najlepsza zakwalifikowana drużyna z 3. miejsca grupy A lub C; B2 vs C2.</p><p class="note">Do ćwierćfinałów awansują po dwie najlepsze drużyny z każdej grupy oraz dwie najlepsze drużyny z 3. miejsca. O tym, które zespoły z 3. miejsc awansują, decydują punkty, bilans rund i liczba wygranych rund.</p></div>';}else $('#formatDescription').innerHTML=`<div class="bracket-format-note"><div class="eyebrow">SCHEMAT FAZY PUCHAROWEJ · ${count} DRUŻYN</div><p>Drabinka prowadzi od ${count===32?'1/8 finału':count===8?'półfinałów':'ćwierćfinałów'} do wielkiego finału.</p></div>`;
  $('#formatTitle').textContent=`SCHEMAT FAZY PUCHAROWEJ · ${count} DRUŻYN`;
  $('#formatCaption').textContent=`Liczba drużyn ustawiona w turnieju: ${count}. Podgląd nie wymaga zakończenia fazy grupowej.`;
 }
 async function init(){
  if(!db){$('#loginStatus').textContent='Brak konfiguracji Supabase.';return;}
  const {data:{session}}=await db.auth.getSession();if(!session){show('#loginPanel');return;}
  const {data:member,error:memberError}=await db.rpc('is_admin_member');if(memberError||member!==true){$('#loginStatus').textContent='To konto nie ma uprawnień administratora.';show('#loginPanel');return;}
  const {data:fresh}=await db.rpc('is_current_user_admin');if(fresh===true){await loadPreview();return;}
  const {data,error}=await db.auth.mfa.listFactors();if(error){$('#mfaIntro').textContent=error.message;show('#mfaPanel');return;}
  const verified=(data?.totp||[]).find(x=>x.status==='verified');if(!verified){$('#mfaIntro').textContent='To konto nie ma skonfigurowanego 2FA. Skonfiguruj je w głównym panelu administratora.';show('#mfaPanel');$('#verifyBtn').textContent='OTWÓRZ PANEL ADMINA';$('#verifyBtn').onclick=()=>location.href='admin.html';return;}
  factorId=verified.id;show('#mfaPanel');
 }
 async function loadPreview(){const {data,error}=await db.from('tournament_state').select('state').eq('id',1).maybeSingle();if(error){$('#mfaStatus').textContent=error.message;show('#mfaPanel');return;}const state=data?.state||{};board(Number(state.teamCount)||16);show('#previewApp');}
 $('#verifyBtn').addEventListener('click',async()=>{if(!factorId)return;try{const code=$('#totpCode').value.trim();const c=await db.auth.mfa.challenge({factorId});if(c.error)throw c.error;challengeId=c.data.id;const v=await db.auth.mfa.verify({factorId,challengeId,code});if(v.error)throw v.error;const {data:fresh}=await db.rpc('is_current_user_admin');if(fresh!==true)throw new Error('Weryfikacja 2FA nie została potwierdzona.');await loadPreview();}catch(e){$('#mfaStatus').textContent=e.message||'Nieprawidłowy kod.';}});
 init().catch(e=>{show('#loginPanel');$('#loginStatus').textContent=e.message||'Nie udało się sprawdzić uprawnień.';});
})();