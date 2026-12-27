(()=>{
 const $=s=>document.querySelector(s), db=window.__siteSupabaseClient || window.supabase?.createClient(window.SUPABASE_URL,window.SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storage:window.localStorage}});
 let factorId=null,challengeId=null;
 const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const show=(id)=>{$('#loginPanel').classList.add('hidden');$('#mfaPanel').classList.add('hidden');$('#previewApp').classList.add('hidden');$(id).classList.remove('hidden')};
 function board(count){
  const is12=count===12;
  $('#formatTitle').textContent=`SCHEMAT FAZY PUCHAROWEJ · ${count} DRUŻYN`;
  $('#formatCaption').textContent=`Liczba drużyn ustawiona w turnieju: ${count}. Podgląd nie wymaga zakończenia fazy grupowej.`;
  if(is12){
   $('#formatDescription').innerHTML='<div class="eyebrow">SCHEMAT FAZY PUCHAROWEJ · 12 DRUŻYN</div><p><strong>Lewa strona:</strong> A1 vs najlepsza zakwalifikowana drużyna z 3. miejsca grupy B lub C; C1 vs A2.</p><p><strong>Prawa strona:</strong> B1 vs najlepsza zakwalifikowana drużyna z 3. miejsca grupy A lub C; B2 vs C2.</p><p class="note">Do ćwierćfinałów awansują po dwie najlepsze drużyny z każdej grupy oraz dwie najlepsze drużyny z 3. miejsc. O tym, które zespoły z 3. miejsc awansują, decydują punkty, bilans rund i liczba wygranych rund.</p>';
   $('#bracketBoard').innerHTML=`
    <div class="bracket-side left"><h3>ĆWIERĆFINAŁY</h3>
     <article class="match-card"><small>ĆWIERĆFINAŁ 1</small><div class="team"><b>A1</b><strong>Zwycięzca grupy A</strong></div><div class="team"><b>B3/C3</b><strong>Najlepsza 3. drużyna B/C</strong></div></article>
     <article class="match-card"><small>ĆWIERĆFINAŁ 2</small><div class="team"><b>C1</b><strong>Zwycięzca grupy C</strong></div><div class="team"><b>A2</b><strong>Drugie miejsce grupy A</strong></div></article>
    </div>
    <div class="bracket-mid left-mid"><h3>PÓŁFINAŁ 1</h3><article class="match-card semifinal"><small>PÓŁFINAŁ 1</small><div class="team"><b>W1</b><strong>Zwycięzca ćwierćfinału 1</strong></div><div class="team"><b>W2</b><strong>Zwycięzca ćwierćfinału 2</strong></div></article></div>
    <div class="bracket-center"><div class="final-label">WIELKI FINAŁ</div><article class="match-card final"><small>FINAŁ</small><div class="team"><b>L</b><strong>Zwycięzca półfinału 1</strong></div><div class="team"><b>P</b><strong>Zwycięzca półfinału 2</strong></div></article><article class="match-card third"><small>MECZ O 3. MIEJSCE</small><p>Przegrani półfinałów</p></article></div>
    <div class="bracket-mid right-mid"><h3>PÓŁFINAŁ 2</h3><article class="match-card semifinal"><small>PÓŁFINAŁ 2</small><div class="team"><b>W3</b><strong>Zwycięzca ćwierćfinału 3</strong></div><div class="team"><b>W4</b><strong>Zwycięzca ćwierćfinału 4</strong></div></article></div>
    <div class="bracket-side right"><h3>ĆWIERĆFINAŁY</h3>
     <article class="match-card"><small>ĆWIERĆFINAŁ 3</small><div class="team"><b>B1</b><strong>Zwycięzca grupy B</strong></div><div class="team"><b>A3/C3</b><strong>Najlepsza 3. drużyna A/C</strong></div></article>
     <article class="match-card"><small>ĆWIERĆFINAŁ 4</small><div class="team"><b>B2</b><strong>Drugie miejsce grupy B</strong></div><div class="team"><b>C2</b><strong>Drugie miejsce grupy C</strong></div></article>
    </div>`;
   $('#scheduleList').innerHTML=[
    ['ĆWIERĆFINAŁ 1','Zwycięzca grupy A','Najlepsza 3. drużyna B/C'],['ĆWIERĆFINAŁ 2','Zwycięzca grupy C','Drugie miejsce grupy A'],['ĆWIERĆFINAŁ 3','Zwycięzca grupy B','Najlepsza 3. drużyna A/C'],['ĆWIERĆFINAŁ 4','Drugie miejsce grupy B','Drugie miejsce grupy C'],['PÓŁFINAŁ 1','Zwycięzca ćwierćfinału 1','Zwycięzca ćwierćfinału 2'],['PÓŁFINAŁ 2','Zwycięzca ćwierćfinału 3','Zwycięzca ćwierćfinału 4'],['WIELKI FINAŁ','Zwycięzca półfinału 1','Zwycięzca półfinału 2'],['MECZ O 3. MIEJSCE','Przegrany półfinału 1','Przegrany półfinału 2']
   ].map((m,i)=>`<article class="schedule-match ${i===6?'schedule-final':''}"><small>${m[0]} · BO3</small><strong>${m[1]} <i>VS</i> ${m[2]}</strong><span>Termin do ustalenia</span><b>Wynik: —</b></article>`).join('');
  }else{
   const rounds=count===8?['PÓŁFINAŁY','WIELKI FINAŁ']:count===32?['1/8 FINAŁU','ĆWIERĆFINAŁY','PÓŁFINAŁY','WIELKI FINAŁ']:['ĆWIERĆFINAŁY','PÓŁFINAŁY','WIELKI FINAŁ'];
   $('#formatDescription').innerHTML=`<div class="eyebrow">SCHEMAT FAZY PUCHAROWEJ · ${count} DRUŻYN</div><p>Drabinka zostanie uzupełniona parami po zakończeniu fazy grupowej.</p><p class="note">Zwycięzcy kolejnych rund awansują do następnego etapu. Podgląd nie zapisuje ani nie publikuje danych.</p>`;
   const leftCount=count===8?1:count===32?4:2;
   const rightCount=leftCount;
   const make=(title,n,prefix,desc)=>Array.from({length:n},(_,i)=>`<article class="match-card"><small>${title} ${i+1}</small><div class="team"><b>${prefix}${i*2+1}</b><strong>${desc}</strong></div><div class="team"><b>${prefix}${i*2+2}</b><strong>Zwycięzca poprzedniej rundy</strong></div></article>`).join('');
   $('#bracketBoard').innerHTML=`<div class="bracket-side left"><h3>${rounds[0]}</h3>${make(rounds[0],leftCount,'A','Uczestnik fazy pucharowej')}</div><div class="bracket-mid left-mid"><h3>PÓŁFINAŁ 1</h3><article class="match-card semifinal"><small>PÓŁFINAŁ 1</small><div class="team"><b>W1</b><strong>Zwycięzca poprzedniej rundy</strong></div><div class="team"><b>W2</b><strong>Zwycięzca poprzedniej rundy</strong></div></article></div><div class="bracket-center"><div class="final-label">WIELKI FINAŁ</div><article class="match-card final"><small>FINAŁ</small><div class="team"><b>L</b><strong>Zwycięzca półfinału 1</strong></div><div class="team"><b>P</b><strong>Zwycięzca półfinału 2</strong></div></article><article class="match-card third"><small>MECZ O 3. MIEJSCE</small><p>Przegrani półfinałów</p></article></div><div class="bracket-mid right-mid"><h3>PÓŁFINAŁ 2</h3><article class="match-card semifinal"><small>PÓŁFINAŁ 2</small><div class="team"><b>W3</b><strong>Zwycięzca poprzedniej rundy</strong></div><div class="team"><b>W4</b><strong>Zwycięzca poprzedniej rundy</strong></div></article></div><div class="bracket-side right"><h3>${rounds[0]}</h3>${make(rounds[0],rightCount,'B','Uczestnik fazy pucharowej')}</div>`;
   $('#scheduleList').innerHTML='<article class="schedule-match"><small>TERMINARZ</small><strong>Terminy i pary zostaną uzupełnione po zamknięciu grup.</strong><span>Termin do ustalenia</span><b>Wynik: —</b></article>';
  }
 }
 async function init(){
  await (window.__siteThemeReady || Promise.resolve('default'));
  const themeLabel=({glass:'Glass 1 · granatowo-lawendowy',glass2:'Glass 2 · grafitowo-pomarańczowy',default:'Domyślny'})[document.documentElement.dataset.siteTheme||'default'];
  const themeStatus=$('#themeLoadStatus'); if(themeStatus) themeStatus.textContent=document.documentElement.dataset.siteThemeError==='1'?'Nie udało się odczytać motywu z Supabase — pokazano styl domyślny.':`Aktywny motyw pobrany z Supabase: ${themeLabel}.`;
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