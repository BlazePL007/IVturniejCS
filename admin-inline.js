const $=s=>document.querySelector(s), safe=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const safeHttps=v=>{try{const u=new URL(String(v||""));return u.protocol==="https:"?u.href:""}catch{return ""}};
const configured=window.SUPABASE_URL&&window.SUPABASE_PUBLISHABLE_KEY?.startsWith("sb_publishable_")&&!window.SUPABASE_PUBLISHABLE_KEY.includes("WSTAW_TUTAJ");
const db=configured&&window.supabase?window.supabase.createClient(window.SUPABASE_URL,window.SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storage:window.localStorage}}):null;
let activeFactor=null,challengeId=null,registrationConfig=null;
function say(el,msg,type=""){el.textContent=msg;el.className="status "+type}
function uiDialog({title="",message="",fields=[],confirmText="ZAPISZ",cancelText="ANULUJ",danger=false,confirmOnly=false}){
 return new Promise(resolve=>{
  const backdrop=document.createElement("div");backdrop.className="ui-modal-backdrop";
  const modal=document.createElement("div");modal.className="ui-modal";modal.setAttribute("role","dialog");modal.setAttribute("aria-modal","true");
  const fieldHtml=fields.map((f,i)=>{const type=f.type||"text";const val=safe(f.value??"");return `<div class="field"><label for="ui-modal-field-${i}">${safe(f.label||"")}</label>${f.options?`<select id="ui-modal-field-${i}" ${f.required?"required":""}>${f.options.map(o=>`<option value="${safe(o.value)}" ${String(o.value)===String(f.value)?"selected":""}>${safe(o.label)}</option>`).join("")}</select>`:f.multiline?`<textarea id="ui-modal-field-${i}" ${f.required?"required":""}>${val}</textarea>`:`<input id="ui-modal-field-${i}" type="${type}" value="${val}" placeholder="${safe(f.placeholder||"")}" ${f.required?"required":""} ${f.min!==undefined?`min="${f.min}"`:""} ${f.step!==undefined?`step="${f.step}"`:""}>`}</div>`}).join("");
  modal.innerHTML=`<h3>${safe(title)}</h3>${message?`<p>${safe(message)}</p>`:""}${fieldHtml}<div class="ui-modal-actions">${confirmOnly?"":`<button type="button" class="btn cancel" data-cancel>${cancelText}</button>`}<button type="button" class="btn ${danger?"danger":""}" data-ok>${confirmText}</button></div>`;
  backdrop.append(modal);document.body.append(backdrop);
  const finish=value=>{document.removeEventListener("keydown",key);cleanupPointer();backdrop.remove();resolve(value)};
  const key=e=>{if(e.key==="Escape"&&!confirmOnly)finish(null);if(e.key==="Enter"&&e.target.tagName!=="TEXTAREA"){e.preventDefault();modal.querySelector('[data-ok]').click()}};
  document.addEventListener("keydown",key);
  // Zaznaczanie tekstu/inputa może rozpocząć się w modalu, a zakończyć poza nim.
  // Zapamiętujemy taki gest globalnie i ignorujemy click wygenerowany po przeciągnięciu.
  let pointerStartedInModal=false;
  let draggedOutsideModal=false;
  const onPointerDown=e=>{pointerStartedInModal=modal.contains(e.target);draggedOutsideModal=false;};
  const onPointerMove=e=>{if(pointerStartedInModal && !modal.contains(e.target))draggedOutsideModal=true;};
  const onPointerUp=()=>{if(pointerStartedInModal && draggedOutsideModal){backdrop.dataset.ignoreNextClick="1";setTimeout(()=>{delete backdrop.dataset.ignoreNextClick},400);}pointerStartedInModal=false;};
  document.addEventListener("pointerdown",onPointerDown,true);
  document.addEventListener("pointermove",onPointerMove,true);
  document.addEventListener("pointerup",onPointerUp,true);
  document.addEventListener("pointercancel",onPointerUp,true);
  const cleanupPointer=()=>{document.removeEventListener("pointerdown",onPointerDown,true);document.removeEventListener("pointermove",onPointerMove,true);document.removeEventListener("pointerup",onPointerUp,true);document.removeEventListener("pointercancel",onPointerUp,true);};
  // Kliknięcie w tło nigdy nie anuluje formularza; drag zaznaczania też nie.
  backdrop.addEventListener("click",e=>{if(backdrop.dataset.ignoreNextClick==="1"){e.preventDefault();e.stopImmediatePropagation();delete backdrop.dataset.ignoreNextClick;}else{e.stopPropagation();}});
  modal.addEventListener("click",e=>e.stopPropagation());
  modal.addEventListener("pointerdown",e=>e.stopPropagation());
  backdrop.addEventListener("pointerdown",e=>e.stopPropagation());
  modal.querySelector('[data-cancel]')?.addEventListener('click',()=>finish(null));
  modal.querySelector('[data-ok]').addEventListener('click',()=>{const values=fields.map((f,i)=>modal.querySelector(`#ui-modal-field-${i}`).value);finish(fields.length?values:true)});
  modal.querySelector('input,select,textarea')?.focus();
 });
}
async function uiPrompt(message,defaultValue="",type="text"){const r=await uiDialog({title:message,fields:[{label:"WARTOŚĆ",value:defaultValue,type}],confirmText:"ZAPISZ"});return r===null?null:r[0]}
async function uiConfirm(message){return (await uiDialog({title:"POTWIERDŹ OPERACJĘ",message,confirmText:"POTWIERDZAM",cancelText:"ANULUJ",danger:true}))===true}
async function uiAlert(message){await uiDialog({title:"INFORMACJA",message,confirmText:"OK",confirmOnly:true});}

function csvCell(value){const text=typeof value==="string"?value:JSON.stringify(value??"");return '"'+String(text).replace(/"/g,'""')+'"'}
function toCsv(headers,rows){return "\uFEFF"+[headers.map(csvCell).join(","),...rows.map(row=>headers.map(h=>csvCell(row[h])).join(","))].join("\r\n")}
function aggregateArchiveEntries(state,key){const totals={},entries=[...(state[key]||[])];[...(state.matches||[]),...(state.playoffs||[])].forEach(m=>entries.push(...(m[key]||[])));entries.forEach(x=>{const player=String(x.player||"").trim();if(!player)return;const k=player.toLocaleLowerCase("pl");if(!totals[k])totals[k]={player,count:0};totals[k].count+=Number(x.count)||0});return Object.values(totals).sort((a,b)=>b.count-a.count)}
async function exportTournamentArchive(){const status=$("#archiveExportStatus");try{if(!window.JSZip)throw new Error("Nie udało się załadować modułu ZIP. Odśwież stronę i spróbuj ponownie.");const label=String($("#archiveYear")?.value||"").trim();if(!label)throw new Error("Wpisz rok lub nazwę edycji.");if(!/^[\p{L}\p{N}_ -]{1,20}$/u.test(label))throw new Error("Użyj maksymalnie 20 znaków: litery, cyfry, spacje, myślnik lub podkreślenie.");if(!await uiConfirm("Utworzyć statyczne archiwum edycji "+label+"? Paczka będzie zawierała publiczne dane turnieju i zatwierdzone drużyny."))return;say(status,"Pobieranie danych turnieju…");const [tr,sr]=await Promise.all([db.from("teams").select("id,name,captain,discord,players,reserve,logo_url,description,anthem_url,created_at,status").eq("status","approved").order("name"),db.from("tournament_state").select("state").eq("id",1).maybeSingle()]);if(tr.error)throw tr.error;if(sr.error)throw sr.error;const state=sr.data?.state||{},teams=tr.data||[],groups=state.groups||[],matches=state.matches||[],playoffs=state.playoffs||[];const groupRows=groups.flatMap(g=>(g.teams||[]).map(t=>({group:g.name,team_id:t.id,team_name:t.name,team:t})));const standings=groups.flatMap(g=>{const rows=(g.teams||[]).map(t=>({id:t.id,name:t.name,M:0,W:0,R:0,P:0,rf:0,ra:0,Pkt:0}));matches.filter(m=>m.group===g.name&&m.played).forEach(m=>{const a=rows.find(x=>x.id===m.team1Id),b=rows.find(x=>x.id===m.team2Id);if(!a||!b)return;let wa=0,wb=0;(m.maps||[]).forEach(x=>{if(x.a===null||x.b===null)return;if(x.a>x.b)wa++;else if(x.b>x.a)wb++;a.rf+=Number(x.a)||0;a.ra+=Number(x.b)||0;b.rf+=Number(x.b)||0;b.ra+=Number(x.a)||0});a.M++;b.M++;a.Pkt+=wa;b.Pkt+=wb;if(wa>wb){a.W++;b.P++}else if(wb>wa){b.W++;a.P++}else{a.R++;b.R++}});rows.forEach(r=>{const o=state.standingsOverrides?.[r.id];if(o)Object.assign(r,o);r.diff=(Number(r.rf)||0)-(Number(r.ra)||0)});rows.sort((a,b)=>(b.Pkt||0)-(a.Pkt||0)||b.diff-a.diff||b.rf-a.rf);return rows.map((r,i)=>({group:g.name,place:i+1,...r}))});const zip=new JSZip(),folder=zip.folder("archive").folder(label),add=(n,h,r)=>folder.file(n,toCsv(h,r));add("teams.csv",["id","name","captain","discord","players","reserve","logo_url","description","anthem_url","created_at"],teams);add("groups.csv",["group","team_id","team_name","team"],groupRows);add("matches.csv",["id","number","stage","group","date","time","team1Id","team1","team2Id","team2","played","maps"],matches);add("standings.csv",["group","place","id","name","M","W","R","P","rf","ra","diff","Pkt"],standings);add("playoffs.csv",["id","round","index","date","time","team1Id","team1","team2Id","team2","played","maps","winnerId","winnerName","loserId","loserName"],playoffs);add("final-standings.csv",["place","id","name"],state.finalStandings||[]);add("mvp.csv",["player","count"],aggregateArchiveEntries(state,"mvpEntries"));add("audience.csv",["player","count"],aggregateArchiveEntries(state,"audienceEntries"));add("maps.csv",["name","image","count"],state.mapStats||[]);folder.file("metadata.json",JSON.stringify({edition:label,exportedAt:new Date().toISOString(),teamCount:teams.length,audienceWinner:state.audienceWinner||"",playoffsClosed:!!state.playoffsClosed},null,2));let index={editions:[]};try{const old=await fetch("archive/index.json?v="+Date.now());if(old.ok)index=await old.json()}catch(_){}const editions=Array.isArray(index.editions)?index.editions:[];if(!editions.includes(label))editions.push(label);editions.sort((a,b)=>String(b).localeCompare(String(a),"pl"));zip.file("archive/index.json",JSON.stringify({editions},null,2));zip.file("archive/README.txt","Rozpakuj zawartosc ZIP w glownym katalogu repozytorium GitHub Pages, zachowujac folder archive/. Zatwierdz i wypchnij zmiany. Podstrona archive.html odczyta CSV statycznie, bez Supabase.\r\n");const blob=await zip.generateAsync({type:"blob",compression:"DEFLATE"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="archiwum-turnieju-"+label+".zip";document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);say(status,"Gotowe. Rozpakuj ZIP w głównym katalogu repozytorium GitHub i wypchnij zmiany.","ok")}catch(e){say(status,e.message||"Nie udało się przygotować archiwum.","error")}}
$("#exportTournamentArchive")?.addEventListener("click",exportTournamentArchive);

async function init(){
 if(!db){$("#loginPanel").classList.remove("hidden");say($("#loginStatus"),"Sprawdź konfigurację Supabase.","error");return}
 const {data:{session}}=await db.auth.getSession();
 if(!session){$("#loginPanel").classList.remove("hidden");return}
 $("#loginPanel").classList.add("hidden");$("#adminEmail").textContent=session.user.email||"";
 // Najpierw sprawdzamy członkostwo administratora. Samo członkostwo nie daje dostępu do danych.
 const {data:isMember,error:memberError}=await db.rpc("is_admin_member");
 if(memberError||isMember!==true){$("#loginPanel").classList.remove("hidden");say($("#loginStatus"),"To konto nie ma uprawnień administratora.","error");return}
 // Serwer uznaje MFA tylko przez 30 minut od ostatniego poprawnego kodu TOTP.
 const {data:freshAdmin}=await db.rpc("is_current_user_admin");
 if(freshAdmin===true){await loadAdmin();return}
 const {data:factorData,error}=await db.auth.mfa.listFactors();
 if(error){$("#mfaPanel").classList.remove("hidden");say($("#mfaStatus"),error.message,"error");return}
 const verified=(factorData?.totp||[]).find(f=>f.status==="verified");
 $("#mfaPanel").classList.remove("hidden");
 if(verified){activeFactor=verified.id;$("#enrollArea").classList.add("hidden");$("#verifyArea").classList.remove("hidden");$("#mfaIntro").textContent="Aby wejść do panelu, ponownie potwierdź dostęp kodem z aplikacji uwierzytelniającej."}
 else {$("#mfaIntro").textContent="To konto administratora nie ma aktywnego 2FA. Skonfiguruj aplikację, aby uzyskać dostęp do panelu."}
}
async function loadAdmin(){
 const {data,error}=await db.rpc("is_current_user_admin");
 if(error||data!==true){$("#adminApp").classList.add("hidden");$("#mfaPanel").classList.remove("hidden");say($("#mfaStatus"),"Wymagane jest świeże potwierdzenie kodem 2FA. Wpisz aktualny kod z aplikacji.","error");return}
 $("#mfaPanel").classList.add("hidden");$("#loginPanel").classList.add("hidden");$("#adminApp").classList.remove("hidden");await loadTeams();await loadAdmins();await loadTournament();
}
$("#enrollBtn").onclick=async()=>{
 try{const {data,error}=await db.auth.mfa.enroll({factorType:"totp",friendlyName:"BlazePL007 Admin"});if(error)throw error;activeFactor=data.id;$("#qrImg").src=data.totp.qr_code;$("#qrArea").classList.remove("hidden");$("#secretText").textContent="Klucz ręczny: "+data.totp.secret;$("#enrollArea").classList.add("hidden");$("#verifyArea").classList.remove("hidden");say($("#mfaStatus"),"Zeskanuj kod QR w aplikacji, a następnie wpisz wygenerowany kod.")}catch(e){say($("#mfaStatus"),e.message,"error")}
};
$("#verifyBtn").onclick=async()=>{
 const code=$("#totpCode").value.trim();
 try{let challenge;if(challengeId){challenge={data:{id:challengeId}}}else{const c=await db.auth.mfa.challenge({factorId:activeFactor});if(c.error)throw c.error;challengeId=c.data.id;challenge=c}
 const {error}=await db.auth.mfa.verify({factorId:activeFactor,challengeId:challenge.data.id,code});if(error)throw error;await loadAdmin()}catch(e){say($("#mfaStatus"),e.message||"Nieprawidłowy kod.","error")}
};
async function loadTeams(){
 const {data,error}=await db.from("teams").select("id,user_id,name,captain,discord,players,reserve,anthem_url,logo_url,description,status,created_at").order("created_at",{ascending:false});
 if(error){$("#teamsList").textContent="Błąd pobierania zgłoszeń: "+error.message;return}
 const filter=$("#statusFilter").value, rows=(data||[]).filter(t=>filter==="all"||t.status===filter);
 $("#teamsList").innerHTML=rows.length?rows.map(t=>`<article class="team-row" data-id="${safe(t.id)}"><div><h3>${safe(t.name)} <span class="tag">${safe(t.status)}</span></h3><p><b>Kapitan:</b> ${safe(t.captain)} · <b>Data zgłoszenia:</b> ${new Date(t.created_at).toLocaleString("pl-PL")}</p><div class="team-details hidden"><p><b>Discord:</b> ${safe(t.discord)}</p><p><b>Skład:</b> ${(Array.isArray(t.players)?t.players:[]).map(safe).join(", ")}</p><p><b>Rezerwowy:</b> ${safe(t.reserve||"brak")}</p><p><b>Hymn drużyny:</b> ${safeHttps(t.anthem_url)?`<a href="${safeHttps(t.anthem_url)}" target="_blank" rel="noopener noreferrer">OTWÓRZ LINK</a>`:"brak"}</p><p><b>Logo drużyny:</b> ${safeHttps(t.logo_url)?`<a href="${safeHttps(t.logo_url)}" target="_blank" rel="noopener noreferrer">OTWÓRZ OBRAZ</a><br><img src="${safeHttps(t.logo_url)}" alt="Logo ${safe(t.name)}" loading="lazy" style="max-width:160px;max-height:120px;object-fit:contain;margin-top:8px;border:1px solid #343039;padding:6px">`:"brak"}</p><p><b>Opis drużyny:</b><br>${safe(t.description||"brak")}</p><p><b>ID konta:</b> ${safe(t.user_id)}</p></div></div><div class="actions"><button type="button" class="preview-action" data-action="preview">PODGLĄD</button>${t.status==="approved"?`<button type="button" class="revoke" data-action="pending">COFNIJ ZATWIERDZENIE</button>`:`<button type="button" class="approve" data-action="approved">ZATWIERDŹ</button><button type="button" data-action="rejected">ODRZUĆ</button>`}<button type="button" data-action="edit">EDYTUJ</button><button type="button" class="danger" data-action="delete">USUŃ</button></div></article>`).join(""):"Brak zgłoszeń dla wybranego filtra.";
}
$("#teamsList").addEventListener("click",async e=>{
 const b=e.target.closest("button[data-action]");if(!b)return;const row=b.closest("[data-id]"),id=row.dataset.id,action=b.dataset.action;
 if(action==="preview"){const details=row.querySelector(".team-details");details.classList.toggle("hidden");b.textContent=details.classList.contains("hidden")?"PODGLĄD":"ZAMKNIJ PODGLĄD";return}
 try{
 if(action==="delete"){if(!await uiConfirm("Na pewno usunąć to zgłoszenie?"))return;const {error}=await db.from("teams").delete().eq("id",id);if(error)throw error}
 else if(action==="edit"){const {data,error}=await db.from("teams").select("*").eq("id",id).single();if(error)throw error;
 const name=await uiPrompt("Nazwa drużyny:",data.name);if(name===null)return;const captain=await uiPrompt("Kapitan:",data.captain);if(captain===null)return;const discord=await uiPrompt("Discord:",data.discord);if(discord===null)return;const players=await uiPrompt("Pięciu graczy (oddziel przecinkami):",Array.isArray(data.players)?data.players.join(", "):"");if(players===null)return;const arr=players.split(",").map(x=>x.trim()).filter(Boolean);if(arr.length!==5)throw new Error("Wpisz dokładnie pięciu graczy.");const reserve=await uiPrompt("Rezerwowy (opcjonalnie):",data.reserve||"");if(reserve===null)return;const anthem_url=await uiPrompt("Link do hymnu drużyny (HTTPS, opcjonalnie):",data.anthem_url||"");if(anthem_url===null)return;const logo_url=await uiPrompt("Link do logo drużyny (HTTPS, opcjonalnie):",data.logo_url||"");if(logo_url===null)return;const description=await uiPrompt("Opis drużyny (opcjonalnie):",data.description||"");if(description===null)return;const validUrl=v=>!v||/^https:\/\//i.test(v);if(!validUrl(anthem_url)||!validUrl(logo_url))throw new Error("Linki muszą zaczynać się od https://");const {error:upErr}=await db.from("teams").update({name,captain,discord,players:arr,reserve:reserve||null,anthem_url:anthem_url||null,logo_url:logo_url||null,description:description||null}).eq("id",id);if(upErr)throw upErr}
 else{const {error}=await db.from("teams").update({status:action}).eq("id",id);if(error)throw error}
 await loadTeams();
 }catch(err){await uiAlert(err.message||"Operacja nie powiodła się.")}
});
$("#statusFilter").onchange=loadTeams;
$("#manualTeamForm").addEventListener("submit",async e=>{
 e.preventDefault();const status=$("#manualTeamStatus"),btn=$("#manualTeamSubmit");
 try{
  const players=$("#manualTeamPlayers").value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  if(players.length!==5)throw new Error("Wpisz dokładnie pięciu zawodników, po jednym w każdej linii.");
  const anthem_url=$("#manualTeamAnthem").value.trim(),logo_url=$("#manualTeamLogo").value.trim();
  for(const [label,value] of [["Hymn",anthem_url],["Logo",logo_url]]){const u=new URL(value);if(u.protocol!=="https:")throw new Error("Link „"+label+"” musi zaczynać się od https://.")}
  const team={name:$("#manualTeamName").value.trim(),captain:$("#manualTeamCaptain").value.trim(),discord:$("#manualTeamDiscord").value.trim(),players,reserve:$("#manualTeamReserve").value.trim()||null,anthem_url,logo_url,description:$("#manualTeamDescription").value.trim(),status:"approved"};
  if(!team.name||!team.captain||!team.description)throw new Error("Uzupełnij nazwę, kapitana i opis drużyny.");
  btn.disabled=true;say(status,"Dodawanie drużyny…");
  const {error}=await db.from("teams").insert(team);if(error)throw error;
  e.target.reset();say(status,"Drużyna została dodana i zatwierdzona. Nie przypisano jej do konta ani grupy.","ok");await loadTeams();
 }catch(err){say(status,err.message||"Nie udało się dodać drużyny.","error")}finally{btn.disabled=false}
});
document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{document.querySelectorAll("[data-tab]").forEach(x=>x.classList.toggle("active",x===b));["submissions","tournament","users","admins","appearance"].forEach(k=>$("#"+k+"Tab").classList.toggle("hidden",b.dataset.tab!==k));if(b.dataset.tab==="tournament")loadTournament();if(b.dataset.tab==="users")loadRegisteredUsers();if(b.dataset.tab==="appearance")loadSiteTheme()});
async function loadRegisteredUsers(){
 const box=$("#usersList"),status=$("#usersStatus");box.textContent="Pobieranie listy użytkowników…";status.textContent="";
 const {data,error}=await db.rpc("admin_list_registered_users");
 if(error){box.textContent="Nie udało się pobrać użytkowników: "+error.message;return}
 const rows=data||[];
 box.innerHTML=rows.length?`<div class="table-wrap"><table class="data-table"><thead><tr><th>E-MAIL</th><th>NICK</th><th>REJESTRACJA</th><th>OSTATNIE LOGOWANIE</th></tr></thead><tbody>${rows.map(u=>`<tr><td>${safe(u.email||"—")}</td><td>${safe(u.nickname||"—")}</td><td>${u.created_at?new Date(u.created_at).toLocaleString("pl-PL"):"—"}</td><td>${u.last_sign_in_at?new Date(u.last_sign_in_at).toLocaleString("pl-PL"):"Jeszcze się nie logował"}</td></tr>`).join("")}</tbody></table></div><p class="note">Liczba kont: ${rows.length}</p>`:"Nie ma jeszcze zarejestrowanych użytkowników.";
}
$("#refreshUsers").onclick=loadRegisteredUsers;
async function loadAdmins(){const {data,error}=await db.from("admin_users").select("user_id,email,created_at").order("created_at");if(error){$("#adminsList").textContent="Nie udało się pobrać listy administratorów: "+error.message;return}
 $("#adminsList").innerHTML=(data||[]).map(a=>`<div class="team-row"><div><b>${safe(a.email||a.user_id)}</b><p>Dodano: ${new Date(a.created_at).toLocaleString("pl-PL")}</p></div><button class="smallbtn danger" data-remove="${safe(a.user_id)}">ODBIERZ</button></div>`).join("")||"Brak administratorów.";
}
$("#addAdmin").onclick=async()=>{const email=$("#newAdminEmail").value.trim();if(!email)return say($("#adminStatus"),"Wpisz adres e-mail.","error");const {error}=await db.rpc("add_admin_by_email",{target_email:email});if(error)return say($("#adminStatus"),error.message,"error");$("#newAdminEmail").value="";say($("#adminStatus"),"Administrator dodany.","ok");loadAdmins()};
$("#adminsList").addEventListener("click",async e=>{const b=e.target.closest("[data-remove]");if(!b)return;if(!await uiConfirm("Odebrać uprawnienia temu administratorowi?"))return;const {error}=await db.rpc("remove_admin",{target_user_id:b.dataset.remove});if(error)say($("#adminStatus"),error.message,"error");else{say($("#adminStatus"),"Uprawnienia odebrane.","ok");loadAdmins()}});
$("#logout").onclick=async()=>{await db.auth.signOut();location.href="login.html"};
db?.auth.onAuthStateChange(()=>{});
// --- Globalny wybór motywu strony ---
async function loadSiteTheme(){
 const select=$("#siteThemeSelect"),status=$("#siteThemeStatus"); if(!select)return;
 const {data,error}=await db.from("site_settings").select("theme").eq("id",1).maybeSingle();
 if(error){say(status,"Nie udało się pobrać motywu: "+error.message,"error");return;}
 select.value=["glass","glass2"].includes(data?.theme)?data.theme:"default";
}
$("#saveSiteTheme")?.addEventListener("click",async()=>{
 const select=$("#siteThemeSelect"),status=$("#siteThemeStatus"),button=$("#saveSiteTheme");
 try{
  const theme=select.value; if(!["default","glass","glass2"].includes(theme))throw new Error("Nieprawidłowy motyw.");
  button.disabled=true;say(status,"Zapisywanie ustawienia…");
  const {error}=await db.from("site_settings").upsert({id:1,theme,updated_at:new Date().toISOString()},{onConflict:"id"});
  if(error)throw error;
  say(status,"Motyw zapisany. Odśwież stronę, aby zobaczyć zmianę.","ok");
 }catch(e){say(status,e.message||"Nie udało się zapisać motywu.","error");}finally{button.disabled=false;}
});

init();

// --- Turniej: dane w jednej publicznie czytelnej pozycji Supabase ---
let tournamentState={teamCount:16,groups:[],matches:[],standingsOverrides:{},playoffs:[],playoffsClosed:false,finalStandings:[],mvpAwards:[],audienceWinner:"",mapStats:[]};
let approvedTournamentTeams=[];
async function getTournament(){const {data,error}=await db.from("tournament_state").select("state").eq("id",1).maybeSingle();if(error)throw error;tournamentState=data?.state||{teamCount:16,groups:[],matches:[],standingsOverrides:{},playoffs:[],playoffsClosed:false};if(typeof tournamentState.playoffsClosed!=="boolean")tournamentState.playoffsClosed=false;return tournamentState}
async function saveTournament(){const {error}=await db.from("tournament_state").upsert({id:1,state:tournamentState,updated_at:new Date().toISOString()});if(error)throw error}
function groupStats(){return tournamentState.groups.map(g=>{const rows=g.teams.map(t=>({id:t.id,name:t.name,M:0,W:0,R:0,P:0,rf:0,ra:0,Pkt:0}));tournamentState.matches.filter(m=>m.group===g.name&&m.played).forEach(m=>{const a=rows.find(x=>x.id===m.team1Id),b=rows.find(x=>x.id===m.team2Id);if(!a||!b)return;a.M++;b.M++;let aw=0,bw=0;(m.maps||[]).forEach(x=>{if(x.a>x.b)aw++;else if(x.b>x.a)bw++;a.rf+=+x.a;a.ra+=+x.b;b.rf+=+x.b;b.ra+=+x.a});if(aw>bw){a.W++;b.P++}else if(bw>aw){b.W++;a.P++}else{a.R++;b.R++}a.Pkt+=aw;b.Pkt+=bw});rows.forEach(r=>{const o=tournamentState.standingsOverrides?.[r.id];if(o)Object.keys(o).forEach(k=>r[k]=Number(o[k])||0);r.diff=r.rf-r.ra});rows.sort((a,b)=>b.Pkt-a.Pkt||b.diff-a.diff||b.rf-a.rf||a.name.localeCompare(b.name,"pl"));return {name:g.name,rows,teams:Array.isArray(g.teams)?g.teams:[]}})}
function syncTournamentNamesFromTeams(){
 const names=new Map((approvedTournamentTeams||[]).map(t=>[String(t.id),String(t.name||'')]));
 let changed=false;
 const setName=(obj,key,idKey)=>{if(!obj||obj[idKey]==null)return;const current=names.get(String(obj[idKey]));if(current&&obj[key]!==current){obj[key]=current;changed=true;}};
 (tournamentState.groups||[]).forEach(g=>(g.teams||[]).forEach(t=>setName(t,'name','id')));
 (tournamentState.matches||[]).forEach(m=>{setName(m,'team1','team1Id');setName(m,'team2','team2Id');});
 (tournamentState.playoffs||[]).forEach(m=>{setName(m,'team1','team1Id');setName(m,'team2','team2Id');setName(m,'winnerName','winnerId');setName(m,'loserName','loserId');});
 (tournamentState.finalStandings||[]).forEach(r=>setName(r,'name','teamId'));
 (tournamentState.mvpAwards||[]).forEach(r=>setName(r,'team','teamId'));
 return changed;
}
async function loadTournament(){try{
 await getTournament();
 const {data:reg,error:regError}=await db.from("tournament_registration").select("id,is_open,closes_at,manual_override").eq("id",1).single();
 if(regError)throw new Error("Nie można pobrać ustawień zapisów: "+regError.message);
 registrationConfig=reg;
 const {data,error}=await db.from("teams").select("id,name").eq("status","approved").order("created_at");
 if(error)throw error;
 approvedTournamentTeams=data||[];
 if(syncTournamentNamesFromTeams())await saveTournament();
 renderTournamentAdmin();
 $("#tournamentTeamCount").value=String(tournamentState.teamCount||16)
 }catch(e){$("#tournamentAdmin").textContent="Błąd pobierania danych turnieju: "+e.message;say($("#tournamentStatus"),"Sprawdź konfigurację turnieju i tabelę tournament_registration w Supabase.","error")}}
function canFinishGroupStage(){
 const expected=(tournamentState.teamCount||16)/4*6;
 return tournamentState.groups.length===(tournamentState.teamCount||16)/4 && tournamentState.groups.every(g=>g.teams?.length===4) && tournamentState.matches.filter(m=>m.stage==='group'||!m.stage).length===expected && tournamentState.matches.filter(m=>m.stage==='group'||!m.stage).every(m=>m.played && (m.maps||[]).length===2 && m.maps.every(x=>Number.isFinite(Number(x.a))&&Number.isFinite(Number(x.b))));
}
function playoffRoundLabel(round){return ({R16:'1/8 finału',QF:'Ćwierćfinały',SF:'Półfinały',FINAL:'Finał',THIRD:'Mecz o 3. miejsce'})[round]||round}

function renderAdminBracketPreview(matches){
 const count=Number(tournamentState.teamCount)||16;
 const source=Array.isArray(matches)?matches:[];
 const first=count===8?'SF':count===32?'R16':'QF';
 const rounds=first==='SF'?['SF','FINAL']:first==='R16'?['R16','QF','SF','FINAL']:['QF','SF','FINAL'];
 const labels={R16:'1/8 FINAŁU',QF:'ĆWIERĆFINAŁY',SF:'PÓŁFINAŁY',FINAL:'WIELKI FINAŁ'};
 const counts={R16:8,QF:4,SF:2,FINAL:1};
 const byRound=r=>(source||[]).filter(m=>m.round===r).sort((a,b)=>Number(a.index)-Number(b.index));
 const card=(m,r,i)=>{
  const fallback=r==='R16'?['Zwycięzca grupy','Drugie miejsce grupy']:r==='QF'?['Zwycięzca 1/8 finału','Zwycięzca 1/8 finału']:r==='SF'?['Zwycięzca ćwierćfinału','Zwycięzca ćwierćfinału']:['Zwycięzca półfinału','Zwycięzca półfinału'];
  return `<article class="bracket-match-card"><small>${labels[r]} ${i}</small><div class="bracket-team"><b>1</b><strong>${safe(m?.team1||fallback[0])}</strong></div><div class="bracket-team"><b>2</b><strong>${safe(m?.team2||fallback[1])}</strong></div></article>`;
 };
 const columns=rounds.map(r=>`<section class="bracket-round-column"><h3>${labels[r]}</h3><div class="bracket-round-matches">${Array.from({length:Math.max(counts[r],byRound(r).length)},(_,i)=>card(byRound(r).find(m=>Number(m.index)===i+1),r,i+1)).join('')}</div></section>`).join('');
 const third=count===8?'':`<section class="bracket-third-place"><article class="bracket-match-card"><small>MECZ O 3. MIEJSCE</small><div class="bracket-team"><b>1</b><strong>Przegrany półfinału 1</strong></div><div class="bracket-team"><b>2</b><strong>Przegrany półfinału 2</strong></div></article></section>`;
 const format12=count===12?'<div class="bracket-format-note"><div class="eyebrow">SCHEMAT FAZY PUCHAROWEJ · 12 DRUŻYN</div><p><strong>Lewa strona:</strong> A1 vs najlepsza zakwalifikowana drużyna z 3. miejsca grupy B lub C; C1 vs A2.</p><p><strong>Prawa strona:</strong> B1 vs najlepsza zakwalifikowana drużyna z 3. miejsca grupy A lub C; B2 vs C2.</p><p class="note">Do ćwierćfinałów awansują po dwie najlepsze drużyny z każdej grupy oraz dwie najlepsze drużyny z 3. miejsc. O tym, które zespoły z 3. miejsc awansują, decydują punkty, bilans rund i liczba wygranych rund.</p><p class="note">Faza pucharowa pojawi się tutaj po zakończeniu fazy grupowej i utworzeniu drabinki przez administratora.</p></div>':'';
 return `<style>.admin-bracket-preview .bracket-board-dynamic{display:grid;grid-template-columns:repeat(${rounds.length},minmax(190px,1fr));gap:14px;align-items:stretch;overflow-x:auto;padding:8px 2px}.admin-bracket-preview .bracket-round-column{min-width:0}.admin-bracket-preview .bracket-round-column h3{text-align:center;color:#ffad24;font-size:12px;margin:0 0 12px}.admin-bracket-preview .bracket-round-matches{display:flex;flex-direction:column;justify-content:space-around;gap:12px;height:calc(100% - 28px)}.admin-bracket-preview .bracket-match-card{border:1px solid var(--line,#444);border-radius:9px;padding:10px;background:var(--panel,#17171c);min-width:0}.admin-bracket-preview .bracket-match-card>small{display:block;color:var(--muted,#aaa);font-size:9px;margin-bottom:8px}.admin-bracket-preview .bracket-team{display:flex;align-items:center;gap:7px;min-height:34px;padding:4px 0}.admin-bracket-preview .bracket-team+.bracket-team{border-top:1px solid var(--line,#444)}.admin-bracket-preview .bracket-team b{min-width:24px;text-align:center;border:1px solid #ffad24;border-radius:5px;padding:4px;color:#ffad24;font-size:9px}.admin-bracket-preview .bracket-team strong{font-size:10px;overflow-wrap:anywhere}.admin-bracket-preview .bracket-third-place{max-width:320px;margin:12px auto}.admin-bracket-preview .bracket-format-note{margin:8px 0;padding:16px 18px;border:1px solid var(--line,#444);border-radius:8px}.admin-bracket-preview .bracket-format-note .eyebrow{color:#ffad24}.admin-bracket-preview .bracket-format-note p{font-size:12px;line-height:1.55}.admin-bracket-preview .bracket-preview-caption{color:var(--muted,#aaa);font-size:11px;margin:8px 0}@media(max-width:850px){.admin-bracket-preview .bracket-board-dynamic{grid-template-columns:repeat(${rounds.length},minmax(170px,1fr))}}</style><div class="admin-bracket-preview"><div class="eyebrow">PODGLĄD ADMINISTRATORA · NIEPUBLIKOWANE</div><p class="bracket-preview-caption">Schemat dopasowany do formatu ${count} drużyn. Podgląd nie zapisuje ani nie publikuje drabinki.</p>${format12}<div class="bracket-board bracket-board-dynamic" style="--bracket-columns:${rounds.length}">${columns}</div>${third}</div>`;
}
function bracketPreviewControls(matches){
 return `<div class="match-actions" style="margin:12px 0"><button class="smallbtn" id="toggleBracketPreview">PODGLĄD DRABINKI · TYLKO ADMIN</button></div><div id="adminBracketPreview" hidden>${renderAdminBracketPreview(matches||[])}</div>`;
}
function renderPlayoffAdmin(groups){
 const ps=Array.isArray(tournamentState.playoffs)?tournamentState.playoffs:[];
 let draftPreview=[];try{if(ps.length)draftPreview=ps;else if(canFinishGroupStage())draftPreview=buildInitialPlayoffs();}catch(e){}
 if(!ps.length)return '<p class="note">Drabinka nie została opublikowana. Po zakończeniu fazy grupowej zostanie utworzona dla wszystkich użytkowników.</p>'+bracketPreviewControls(draftPreview);
 const rounds=['R16','QF','SF','FINAL','THIRD'];
 const qualifierEditor=Number(tournamentState.teamCount)===12&&!tournamentState.playoffsClosed
  ? `<div class="panel"><p class="section-help"><b>AWANS Z 3. MIEJSC</b><br>Domyślnie system wybiera dwie drużyny na podstawie końcowej tabeli grupowej. Administrator może zmienić ten wybór przed rozegraniem ćwierćfinałów. Aktualnie: ${(tournamentState.playoffQualification?.thirdGroups||[]).join(' i ')||'wybór automatyczny'}.</p><div class="match-actions"><button class="smallbtn" id="editThirdPlaceQualifiers" ${ps.some(m=>['QF','R16'].includes(m.round)&&m.played)?'disabled':''}>EDYTUJ AWANS Z 3. MIEJSC</button></div></div>`
  : '';
 const roundsHtml=rounds.filter(r=>ps.some(m=>m.round===r)).map(r=>`<details class="sub-accordion" open><summary>${playoffRoundLabel(r)}</summary><div class="sub-content">${ps.filter(m=>m.round===r).map(m=>`<article class="match-card"><h4>${safe(m.team1)} <span style="color:#ffad24">VS</span> ${safe(m.team2)}</h4><p class="match-meta">${m.date?safe(m.date+' · '+(m.time||'')):'Termin nieustawiony'} · BO3<br>${m.played?(m.maps||[]).filter(x=>x&&x.a!==null&&x.b!==null).map((x,i)=>`Mapa ${i+1}: ${x.a}:${x.b}`).join(' · '):'Wynik nieustawiony'}${m.winnerName?`<br><b>Zwycięzca: ${safe(m.winnerName)}</b>`:''}</p>${tournamentState.playoffsClosed?'<p class="note">Faza pucharowa została zamknięta.</p>':`<div class="match-actions"><button class="smallbtn" data-playoff-date="${safe(m.id)}">USTAW TERMIN</button><button class="smallbtn" data-playoff-score="${safe(m.id)}" ${m.team1Id&&m.team2Id?'':'disabled'}>WPISZ WYNIK BO3</button>${m.played?`<button class="smallbtn danger" data-reset-playoff-result="${safe(m.id)}">RESETUJ WYNIK</button>`:''}</div>`}</article>`).join('')}</div></details>`).join('');
 return bracketPreviewControls(ps)+qualifierEditor+roundsHtml;
}
function makePlayoffMatch(round,index,a,b){return {id:`po_${round}_${index}_${Date.now()}`,stage:'playoff',round,index,team1Id:a.id,team1:a.name,team2Id:b.id,team2:b.name,maps:[{a:null,b:null},{a:null,b:null},{a:null,b:null}],played:false,winnerId:null,winnerName:null};}
function buildInitialPlayoffs(){
 const standings=groupStats();
 const by=Object.fromEntries(standings.map(g=>[g.name.replace('Grupa ','').trim(),g.rows]));
 if(tournamentState.teamCount===8){return [makePlayoffMatch('SF',1,by.A[0],by.B[1]),makePlayoffMatch('SF',2,by.B[0],by.A[1])];}
 if(Number(tournamentState.teamCount)===12){
  const compare=(a,b)=>(b.Pkt-a.Pkt)||(b.diff-a.diff)||(b.rf-a.rf)||a.name.localeCompare(b.name,'pl');
  const thirdPlaces=standings.map(g=>({...g.rows[2],group:g.name.replace(/^Grupa\\s+/i,'').trim(),groupPlace:3})).sort(compare);
  const qualifiedThirds=thirdPlaces.slice(0,2);
  if(qualifiedThirds.length!==2)throw new Error('Nie udało się ustalić dwóch najlepszych drużyn z 3. miejsc.');
  const thirdByGroup=Object.fromEntries(qualifiedThirds.map(t=>[t.group,t]));
  const a1=by.A?.[0],a2=by.A?.[1],b1=by.B?.[0],b2=by.B?.[1],c1=by.C?.[0],c2=by.C?.[1];
  const aThird=thirdByGroup.A,bThird=thirdByGroup.B,cThird=thirdByGroup.C;
  const leftOpponent=bThird||cThird;
  const rightOpponent=aThird||cThird;
  if(!a1||!a2||!b1||!b2||!c1||!c2||!leftOpponent||!rightOpponent||leftOpponent.id===rightOpponent.id)
   throw new Error('Nie można ułożyć drabinki 12 drużyn według ustalonego schematu.');
  // Schemat: lewa strona A1–(B3/C3), C1–A2;
  // prawa strona B1–(A3/C3), B2–C2.
  return [
   makePlayoffMatch('QF',1,a1,leftOpponent),
   makePlayoffMatch('QF',2,c1,a2),
   makePlayoffMatch('QF',3,b1,rightOpponent),
   makePlayoffMatch('QF',4,b2,c2)
  ];
 }
 if(tournamentState.teamCount===16){return [makePlayoffMatch('QF',1,by.A[0],by.B[1]),makePlayoffMatch('QF',2,by.B[0],by.A[1]),makePlayoffMatch('QF',3,by.C[0],by.D[1]),makePlayoffMatch('QF',4,by.D[0],by.C[1])];}
 const out=[];const pairs=[['A','B'],['B','A'],['C','D'],['D','C'],['E','F'],['F','E'],['G','H'],['H','G']];pairs.forEach((p,i)=>out.push(makePlayoffMatch('R16',i+1,by[p[0]][0],by[p[1]][1])));return out;
}
async function editThirdPlaceQualifiers(){
 if(tournamentState.playoffsClosed)throw new Error('Faza pucharowa jest zamknięta.');
 const qf1=tournamentState.playoffs.find(m=>m.round==='QF'&&m.index===1);
 const qf3=tournamentState.playoffs.find(m=>m.round==='QF'&&m.index===3);
 if(!qf1||!qf3)throw new Error('Nie znaleziono obu meczów ćwierćfinałowych wymaganych dla schematu 12 drużyn.');
 if(qf1.played||qf3.played)throw new Error('Nie można zmienić awansujących z 3. miejsc po rozegraniu któregoś z tych ćwierćfinałów.');
 const standings=Array.isArray(tournamentState.groupStandingsSnapshot)&&tournamentState.groupStandingsSnapshot.length?tournamentState.groupStandingsSnapshot.map(g=>({name:g.group,rows:g.rows})):groupStats();
 const thirds=standings.map(g=>({group:g.name.replace(/^Grupa\\s+/i,'').trim(),team:g.rows[2]})).filter(x=>x.team);
 if(thirds.length!==3)throw new Error('Nie można odczytać trzecich miejsc ze wszystkich trzech grup.');
 const current=(tournamentState.playoffQualification?.thirdGroups||[]).join(',');
 const answer=await uiPrompt('Wpisz dwie grupy, których drużyny z 3. miejsca mają awansować (np. B,C). Dostępne: A, B, C.',current||'');
 if(answer===null)return;
 const chosen=answer.toUpperCase().replace(/\\s/g,'').split(/[;,]/).filter(Boolean);
 if(chosen.length!==2||new Set(chosen).size!==2||chosen.some(x=>!['A','B','C'].includes(x)))throw new Error('Wpisz dokładnie dwie różne grupy: A, B lub C (np. B,C).');
 const byGroup=Object.fromEntries(thirds.map(x=>[x.group,x.team]));
 if(chosen.some(x=>!byGroup[x]))throw new Error('Brakuje drużyny z 3. miejsca w wybranej grupie.');
 const leftGroup=chosen.includes('B')?'B':'C';
 const rightGroup=chosen.includes('A')?'A':'C';
 const left=byGroup[leftGroup],right=byGroup[rightGroup];
 if(!left||!right||left.id===right.id)throw new Error('Wybrane drużyny nie tworzą poprawnego zestawu.');
 const a1=standings.find(g=>g.name.replace(/^Grupa\\s+/i,'').trim()==='A')?.rows[0];
 const b1=standings.find(g=>g.name.replace(/^Grupa\\s+/i,'').trim()==='B')?.rows[0];
 if(!a1||!b1)throw new Error('Brakuje zwycięzców grup A lub B.');
 if(!await uiConfirm(`Ustawić awans drużyn ${byGroup[chosen[0]].name} i ${byGroup[chosen[1]].name}?\\n\\nĆwierćfinał 1: ${a1.name} vs ${left.name}\\nĆwierćfinał 3: ${b1.name} vs ${right.name}`))return;
 const updateOpponent=(m,team)=>{m.team2Id=team.id;m.team2=team.name;m.played=false;m.maps=[{a:null,b:null,name:''},{a:null,b:null,name:''},{a:null,b:null,name:''}];m.winnerId=null;m.winnerName=null;m.loserId=null;m.loserName=null;};
 updateOpponent(qf1,left);updateOpponent(qf3,right);
 tournamentState.playoffQualification={thirdGroups:chosen,source:'admin',updatedAt:new Date().toISOString()};
 await saveTournament();renderTournamentAdmin();
 say($('#tournamentStatus'),'Zapisano ręczny wybór drużyn z 3. miejsc i zaktualizowano ćwierćfinały.','ok');
}
function buildNextPlayoffRound(round){
 const ps=tournamentState.playoffs.filter(m=>m.round===round);if(!ps.length||ps.some(m=>!m.played||!m.winnerId))return;
 const ordered=[...ps].sort((a,b)=>a.index-b.index);let next=[];
 if(round==='R16'||round==='QF'){for(let i=0;i<ordered.length;i+=2){const a=ordered[i],b=ordered[i+1];if(a&&b)next.push(makePlayoffMatch(round==='R16'?'QF':'SF',next.length+1,{id:a.winnerId,name:a.winnerName},{id:b.winnerId,name:b.winnerName}));}}
 else if(round==='SF'&&!tournamentState.playoffs.some(m=>m.round==='FINAL')){const a=ordered[0],b=ordered[1];if(a&&b){next.push(makePlayoffMatch('FINAL',1,{id:a.winnerId,name:a.winnerName},{id:b.winnerId,name:b.winnerName}));next.push({id:`po_THIRD_1_${Date.now()}`,stage:'playoff',round:'THIRD',index:1,team1Id:a.loserId,team1:a.loserName,team2Id:b.loserId,team2:b.loserName,maps:[{a:null,b:null},{a:null,b:null},{a:null,b:null}],played:false,winnerId:null,winnerName:null});}}
 if(next.length)tournamentState.playoffs.push(...next);
}
async function finishGroupStage(){if(Array.isArray(tournamentState.playoffs)&&tournamentState.playoffs.length)throw new Error('Drabinka już istnieje. Nie zostanie nadpisana, aby zachować wpisane wyniki play-off.');if(!canFinishGroupStage())throw new Error('Nie można zakończyć fazy grupowej: sprawdź, czy wszystkie mecze mają komplet wyników i każda grupa ma 4 drużyny.');if(!await uiConfirm('Zakończyć fazę grupową i utworzyć automatyczną drabinkę? Końcowe miejsca w grupach zostaną zapisane dla play-off.'))return;const standings=groupStats();tournamentState.groupStandingsSnapshot=standings.map(g=>({group:g.name,rows:g.rows.map((r,index)=>({...r,place:index+1}))}));tournamentState.playoffs=buildInitialPlayoffs();if(Number(tournamentState.teamCount)===12){const byId=new Map(standings.flatMap(g=>g.rows.map((r,i)=>[r.id,{group:g.name.replace(/^Grupa\\s+/i,'').trim(),place:i+1}])));const qf1=tournamentState.playoffs.find(m=>m.round==='QF'&&m.index===1),qf3=tournamentState.playoffs.find(m=>m.round==='QF'&&m.index===3);tournamentState.playoffQualification={thirdGroups:[byId.get(qf1?.team2Id)?.group,byId.get(qf3?.team2Id)?.group].filter(Boolean),source:'standings',updatedAt:new Date().toISOString()};}await saveTournament();renderTournamentAdmin();say($('#tournamentStatus'),'Faza grupowa zakończona. Zapisano końcowe miejsca i utworzono drabinkę fazy pucharowej.','ok');}
async function reopenGroupStage(){if(!await uiConfirm('Cofnąć zakończenie fazy grupowej? Cała drabinka i wyniki play-off zostaną usunięte.'))return;tournamentState.playoffs=[];tournamentState.playoffsClosed=false;delete tournamentState.groupStandingsSnapshot;delete tournamentState.playoffQualification;await saveTournament();renderTournamentAdmin();say($('#tournamentStatus'),'Faza grupowa ponownie otwarta. Drabinka została usunięta.','ok');}
function calculateFinalStandings(){const ps=tournamentState.playoffs||[];const byRound=r=>ps.filter(m=>m.round===r).sort((a,b)=>a.index-b.index);const final=byRound('FINAL')[0],third=byRound('THIRD')[0];if(!final?.winnerId||!third?.winnerId)throw new Error('Brakuje rozstrzygniętego finału lub meczu o 3. miejsce.');const out=[{place:1,teamId:final.winnerId,name:final.winnerName},{place:2,teamId:final.loserId,name:final.loserName},{place:3,teamId:third.winnerId,name:third.winnerName},{place:4,teamId:third.loserId,name:third.loserName}];const qf=byRound('QF'),r16=byRound('R16');qf.forEach(m=>{if(m.loserId)out.push({place:0,teamId:m.loserId,name:m.loserName,_tier:5})});r16.forEach(m=>{if(m.loserId)out.push({place:0,teamId:m.loserId,name:m.loserName,_tier:9})});const placed=new Set(out.map(x=>x.teamId));const groupRows=groupStats().flatMap(g=>g.rows.map((r,i)=>({...r,group:g.name,groupPlace:i+1}))).filter(r=>!placed.has(r.id));groupRows.sort((a,b)=>a.groupPlace-b.groupPlace||b.Pkt-a.Pkt||b.diff-a.diff||b.rf-a.rf||a.name.localeCompare(b.name,'pl'));groupRows.forEach(r=>out.push({place:0,teamId:r.id,name:r.name,_tier:r.groupPlace<=2?99:17+r.groupPlace}));const eliminated=out.filter(x=>!x.place).sort((a,b)=>(a._tier||99)-(b._tier||99));eliminated.forEach((x,i)=>x.place=i+5);return out.sort((a,b)=>a.place-b.place).map(({place,teamId,name})=>({place,teamId,name}));}
async function closePlayoffStage(){const ps=Array.isArray(tournamentState.playoffs)?tournamentState.playoffs:[];if(!ps.length)throw new Error('Nie utworzono jeszcze drabinki.');if(ps.some(m=>!m.played||!m.winnerId))throw new Error('Nie można zamknąć fazy pucharowej: najpierw wpisz wyniki wszystkich meczów, w tym finału i meczu o 3. miejsce.');if(!await uiConfirm('Zamknąć fazę pucharową? Edycja terminów i wyników zostanie zablokowana, a klasyfikacja końcowa zostanie opublikowana.'))return;tournamentState.finalStandings=calculateFinalStandings();tournamentState.playoffsClosed=true;await saveTournament();renderTournamentAdmin();say($('#tournamentStatus'),'Faza pucharowa zamknięta. Opublikowano klasyfikację końcową.','ok');}
async function editFinalStandings(){const list=[...(tournamentState.finalStandings||[])];if(!list.length)throw new Error('Nie ma jeszcze klasyfikacji końcowej.');for(const row of list){const value=await uiPrompt(`Miejsce ${row.place} — wpisz nazwę drużyny:`,row.name);if(value===null)return;if(!value.trim())throw new Error('Nazwa drużyny nie może być pusta.');row.name=value.trim();}tournamentState.finalStandings=list;await saveTournament();renderTournamentAdmin();say($('#tournamentStatus'),'Zapisano ręcznie poprawioną klasyfikację końcową.','ok');}

function normalizeMatchDate(value){
 const raw=String(value??'').trim();
 if(!raw)return '';
 let match=raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
 if(!match){const pl=raw.match(/^(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})$/);if(pl)match=[raw,pl[3],pl[2],pl[1]];}
 if(!match)throw new Error('Podaj datę w formacie RRRR-MM-DD.');
 const year=Number(match[1]),month=Number(match[2]),day=Number(match[3]);
 const d=new Date(Date.UTC(year,month-1,day));
 if(d.getUTCFullYear()!==year||d.getUTCMonth()!==month-1||d.getUTCDate()!==day)throw new Error('Podana data nie istnieje.');
 return `${String(year).padStart(4,'0')}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
}
async function editPlayoffDate(m){const dateInput=await uiPrompt('Data meczu (RRRR-MM-DD):',m.date||'');if(dateInput===null)return;const date=normalizeMatchDate(dateInput);const timeInput=await uiPrompt('Godzina meczu (HH:MM):',m.time||'');if(timeInput===null)return;const time=String(timeInput).trim();if(time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw new Error('Podaj godzinę w formacie HH:MM.');m.date=date;m.time=time;await saveTournament();renderTournamentAdmin();say($('#tournamentStatus'),'Zapisano termin meczu play-off.','ok');}
async function editPlayoffScore(m){const maps=[];let winsA=0,winsB=0;for(let i=0;i<2;i++){const a=await uiPrompt(`Mapa ${i+1} — rundy ${m.team1}:`,'');if(a===null)return;const b=await uiPrompt(`Mapa ${i+1} — rundy ${m.team2}:`,'');if(b===null)return;const x=Number(a),y=Number(b);if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x===y)throw new Error('Wynik mapy musi być nieujemny i nie może być remisu.');const mapName=await uiPrompt(`Nazwa mapy ${i+1} (np. Mirage, Ancient, Dust2):`,'');if(mapName===null)return;maps.push({a:x,b:y,name:mapName.trim()});if(x>y)winsA++;else winsB++;}
 if(winsA===1&&winsB===1){const a=await uiPrompt(`Mapa 3 — rundy ${m.team1}:`,'');if(a===null)return;const b=await uiPrompt(`Mapa 3 — rundy ${m.team2}:`,'');if(b===null)return;const x=Number(a),y=Number(b);if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x===y)throw new Error('Wynik trzeciej mapy musi być nieujemny i nie może być remisu.');const mapName=await uiPrompt('Nazwa mapy 3 (np. Mirage, Ancient, Dust2):','');if(mapName===null)return;maps.push({a:x,b:y,name:mapName.trim()});if(x>y)winsA++;else winsB++;}else maps.push({a:null,b:null,name:''});
 const downstream={R16:['QF','SF','FINAL','THIRD'],QF:['SF','FINAL','THIRD'],SF:['FINAL','THIRD'],FINAL:[],THIRD:[]};const drop=downstream[m.round]||[];tournamentState.playoffs=tournamentState.playoffs.filter(x=>x.id===m.id||!drop.includes(x.round));syncMapStatsForMatch(m.maps,maps,m.played===true);m.maps=maps;m.played=true;m.winnerId=winsA>winsB?m.team1Id:m.team2Id;m.winnerName=winsA>winsB?m.team1:m.team2;m.loserId=winsA>winsB?m.team2Id:m.team1Id;m.loserName=winsA>winsB?m.team2:m.team1;buildNextPlayoffRound(m.round);await saveTournament();renderTournamentAdmin();say($('#tournamentStatus'),'Zapisano wynik BO3 i zaktualizowano drabinkę.','ok');}
function parsePlayerCounts(raw){const out=[];for(const line of raw.split(/\r?\n/)){const v=line.trim();if(!v)continue;const i=v.lastIndexOf('=');if(i<1)throw new Error('Każdy wiersz wpisz jako Nick=liczba.');const player=v.slice(0,i).trim(),count=Number(v.slice(i+1).trim());if(!player||!Number.isInteger(count)||count<0)throw new Error('Nieprawidłowy wpis: '+v);out.push({player,count});}return out;}
function buildPlayerTotals(kind){const key=kind==='mvp'?'mvpEntries':'audienceEntries',totals={};const entries=[...(tournamentState[key]||[])];/* Zachowanie starszych wpisów przypisanych wcześniej do meczów. */[...(tournamentState.matches||[]),...(tournamentState.playoffs||[])].forEach(m=>entries.push(...(m[key]||[])));entries.forEach(x=>{const player=String(x.player||'').trim();if(!player)return;const k=player.toLowerCase();if(!totals[k])totals[k]={player,count:0};totals[k].count+=Number(x.count)||0;});return Object.values(totals).sort((a,b)=>b.count-a.count||a.player.localeCompare(b.player,'pl'));}
async function addPlayerCountFromForm(kind){const mvp=kind==='mvp';const key=mvp?'mvpEntries':'audienceEntries';const label=mvp?'MVP':'punkty nagrody publiczności';const nickInput=document.getElementById(mvp?'mvpPlayerNick':'audiencePlayerNick');const countInput=document.getElementById(mvp?'mvpAddCount':'audienceAddCount');const player=String(nickInput?.value||'').trim();const count=Number(countInput?.value);if(!player)throw new Error('Wpisz nick zawodnika.');if(!Number.isInteger(count)||count<1)throw new Error('Wpisz liczbę większą od zera.');if(!Array.isArray(tournamentState[key]))tournamentState[key]=[];tournamentState[key].push({player,count});await saveTournament();renderTournamentAdminPreservingDetails();say($('#tournamentStatus'),'Dodano '+count+' '+(mvp?'MVP':'punktów')+' dla '+player+'. Ranking został zaktualizowany.','ok');}
async function editPlayerTotal(kind,player){
 const key=kind==='mvp'?'mvpEntries':'audienceEntries';
 const current=buildPlayerTotals(kind).find(x=>x.player.toLowerCase()===player.toLowerCase());if(!current)return;
 const countText=await uiPrompt(kind==='mvp'?'Ustaw łączną liczbę MVP:':'Ustaw łączną liczbę punktów:',String(current.count));if(countText===null)return;
 const count=Number(countText);if(!Number.isInteger(count)||count<0)throw new Error('Wartość musi być nieujemną liczbą całkowitą.');
 tournamentState[key]=(tournamentState[key]||[]).filter(x=>String(x.player||'').trim().toLowerCase()!==player.toLowerCase());
 [...(tournamentState.matches||[]),...(tournamentState.playoffs||[])].forEach(m=>{m[key]=(m[key]||[]).filter(x=>String(x.player||'').trim().toLowerCase()!==player.toLowerCase())});
 if(count>0)tournamentState[key].push({player,count});
 await saveTournament();renderTournamentAdminPreservingDetails();say($('#tournamentStatus'),'Zaktualizowano wynik zawodnika.','ok');
}
async function deletePlayerTotal(kind,player){
 const key=kind==='mvp'?'mvpEntries':'audienceEntries';if(!await uiConfirm(`Usunąć wszystkie wpisy ${kind==='mvp'?'MVP':'punktów'} zawodnika ${player}?`))return;
 tournamentState[key]=(tournamentState[key]||[]).filter(x=>String(x.player||'').trim().toLowerCase()!==player.toLowerCase());
 [...(tournamentState.matches||[]),...(tournamentState.playoffs||[])].forEach(m=>{m[key]=(m[key]||[]).filter(x=>String(x.player||'').trim().toLowerCase()!==player.toLowerCase())});
 await saveTournament();renderTournamentAdminPreservingDetails();say($('#tournamentStatus'),'Usunięto wpisy zawodnika.','ok');
}
async function resetStats(kind){
 const key=kind==='mvp'?'mvpEntries':'audienceEntries',label=kind==='mvp'?'MVP':'punktów publiczności';
 if(!await uiConfirm(`Czy na pewno wyzerować całą klasyfikację ${label}? Tej operacji nie można cofnąć.`))return;
 tournamentState[key]=[];[...(tournamentState.matches||[]),...(tournamentState.playoffs||[])].forEach(m=>{m[key]=[]});
 await saveTournament();renderTournamentAdminPreservingDetails();say($('#tournamentStatus'),`Wyzerowano klasyfikację ${label}.`,'ok');
}
async function resetMapStats(){
 if(!await uiConfirm('Czy na pewno usunąć wszystkie mapy z klasyfikacji? Tej operacji nie można cofnąć.'))return;
 tournamentState.mapStats=[];await saveTournament();renderTournamentAdmin();say($('#tournamentStatus'),'Wyzerowano klasyfikację map.','ok');
}
function syncMapStatsForMatch(previousMaps,nextMaps,wasPlayed){
 if(!Array.isArray(tournamentState.mapStats))tournamentState.mapStats=[];
 const normalize=name=>String(name||'').trim().replace(/\s+/g,' ').toLocaleLowerCase('pl');
 const adjust=(maps,delta)=>{(maps||[]).forEach(map=>{const name=String(map?.name||'').trim().replace(/\s+/g,' ');if(!name)return;const key=normalize(name);let item=tournamentState.mapStats.find(x=>normalize(x.name)===key);if(!item&&delta>0){item={name,image:'',count:0};tournamentState.mapStats.push(item);}if(item)item.count=Math.max(0,(Number(item.count)||0)+delta);});};
 if(wasPlayed)adjust(previousMaps,-1);
 adjust(nextMaps,1);
}
async function resetGroupMatchResult(m){
 if(!m?.played)return;
 if(!await uiConfirm(`Usunąć wynik meczu ${m.team1} vs ${m.team2}? Termin meczu i para drużyn pozostaną bez zmian.`))return;
 syncMapStatsForMatch(m.maps,[],true);
 m.maps=[{a:null,b:null,name:''},{a:null,b:null,name:''}];
 m.played=false;
 if(tournamentState.standingsOverrides){
  delete tournamentState.standingsOverrides[m.team1Id];
  delete tournamentState.standingsOverrides[m.team2Id];
 }
 await saveTournament();renderTournamentAdmin();
 say($('#tournamentStatus'),'Wynik meczu został zresetowany. Termin i drużyny pozostały bez zmian.','ok');
}
async function resetPlayoffMatchResult(m){
 if(!m?.played)return;
 if(tournamentState.playoffsClosed)throw new Error('Faza pucharowa jest zamknięta.');
 if(!await uiConfirm(`Usunąć wynik meczu ${m.team1} vs ${m.team2}? Późniejsze rundy zależne od tego wyniku również zostaną usunięte.`))return;
 const downstream={R16:['QF','SF','FINAL','THIRD'],QF:['SF','FINAL','THIRD'],SF:['FINAL','THIRD'],FINAL:[],THIRD:[]};
 syncMapStatsForMatch(m.maps,[],true);
 m.maps=[{a:null,b:null,name:''},{a:null,b:null,name:''},{a:null,b:null,name:''}];
 m.played=false;m.winnerId=null;m.winnerName=null;m.loserId=null;m.loserName=null;
 const drop=downstream[m.round]||[];
 if(drop.length)tournamentState.playoffs=tournamentState.playoffs.filter(x=>x.id===m.id||!drop.includes(x.round));
 await saveTournament();renderTournamentAdmin();
 say($('#tournamentStatus'),'Wynik meczu play-off został zresetowany. Usunięto również zależne rundy.','ok');
}
async function editMapStat(index){const old=tournamentState.mapStats?.[index]||{};const name=await uiPrompt('Nazwa mapy:',old.name||'');if(name===null)return;if(!name.trim())throw new Error('Podaj nazwę mapy.');const image=await uiPrompt('Link do obrazka mapy (URL):',old.image||'');if(image===null)return;const countText=await uiPrompt('Ile razy mapa została rozegrana?',String(old.count??0));if(countText===null)return;const count=Number(countText);if(!Number.isInteger(count)||count<0)throw new Error('Liczba rozegranych map musi być nieujemną liczbą całkowitą.');if(!Array.isArray(tournamentState.mapStats))tournamentState.mapStats=[];const item={name:name.trim(),image:image.trim(),count};if(index===null)tournamentState.mapStats.push(item);else tournamentState.mapStats[index]=item;await saveTournament();renderTournamentAdmin();say($('#tournamentStatus'),'Zapisano mapę.','ok');}
function renderTournamentAdmin(){
 const groups=groupStats();
 const teamCards=groups.map(g=>`<div class="team-row"><h4>${safe(g.name)}</h4>${[0,1,2,3].map(i=>{const selected=g.teams[i]?.id||"";const usedElsewhere=new Set(groups.flatMap(other=>other.teams.map(t=>t.id)).filter(id=>id!==selected));return `<div class="field"><label>${i+1}. DRUŻYNA</label><select class="group-team-select" data-group="${safe(g.name)}" data-slot="${i}"><option value="">— wybierz zatwierdzoną drużynę —</option>${approvedTournamentTeams.filter(t=>!usedElsewhere.has(t.id)).map(t=>`<option value="${safe(t.id)}" ${t.id===selected?'selected':''}>${safe(t.name)}</option>`).join("")}</select></div>`}).join("")}</div>`).join("");
 const groupTables=groups.map(g=>`<details class="sub-accordion"><summary>${safe(g.name)} · tabela grupy</summary><div class="sub-content"><div class="table-scroll"><table><thead><tr><th>Drużyna</th><th>M</th><th>W</th><th>R</th><th>P</th><th>Rundy</th><th>Pkt</th><th></th></tr></thead><tbody>${g.rows.map(r=>`<tr><td>${safe(r.name)}</td><td>${r.M}</td><td>${r.W}</td><td>${r.R}</td><td>${r.P}</td><td>${r.rf}:${r.ra}</td><td>${r.Pkt}</td><td><button class="smallbtn" data-edit-standing="${safe(r.id)}">EDYTUJ STATYSTYKI</button></td></tr>`).join("")}</tbody></table></div></div></details>`).join("");
 const matchGroups=groups.map(g=>{const ms=tournamentState.matches.filter(m=>m.group===g.name);return `<details class="sub-accordion"><summary>${safe(g.name)} · ${ms.length} meczów</summary><div class="sub-content">${ms.map(m=>{const a=m.maps?.[0]||{},b=m.maps?.[1]||{};return `<article class="match-card"><h4>${safe(m.team1)} <span style="color:#ffad24">VS</span> ${safe(m.team2)}</h4><p class="match-meta">${m.date?safe(m.date+' · '+(m.time||'')):'Termin nieustawiony'}<br>Mapa 1: ${m.played?(a.name?safe(a.name)+' ':'')+a.a+':'+a.b:'—'} · Mapa 2: ${m.played?(b.name?safe(b.name)+' ':'')+b.a+':'+b.b:'—'}</p><div class="match-actions"><button class="smallbtn" data-edit-pair="${safe(m.id)}">EDYTUJ PARĘ</button><button class="smallbtn" data-edit-match="${safe(m.id)}">EDYTUJ WYNIK</button>${m.played?`<button class="smallbtn danger" data-reset-group-result="${safe(m.id)}">RESETUJ WYNIK</button>`:''}<button class="smallbtn" data-edit-date="${safe(m.id)}">USTAW TERMIN</button></div></article>`}).join("")||'<p class="section-help">Brak meczów w tej grupie.</p>'}</div></details>`}).join("");
 $("#tournamentAdmin").innerHTML=`
 <details class="tourney-accordion"><summary><span>1.</span><span>USTAWIENIA I PRZYDZIAŁ DRUŻYN<small>Format turnieju, grupy i przypisanie zespołów</small></span></summary><div class="tourney-content">
 <details class="sub-accordion" open><summary>ZAPISY DO TURNIEJU</summary><div class="sub-content">
 <p class="section-help">Ręcznie włącz lub wyłącz możliwość rejestracji i wysyłania zgłoszeń drużyn.</p>
 <p class="note" id="registrationAdminStatus">Status zapisów: ${registrationConfig?.is_open ? "WŁĄCZONE" : "WYŁĄCZONE"}</p>
 <button class="btn ${registrationConfig?.is_open ? "danger" : ""}" id="toggleRegistration">${registrationConfig?.is_open ? "WYŁĄCZ ZAPISY" : "WŁĄCZ ZAPISY"}</button>
 </div></details>
 <details class="sub-accordion"><summary>Format turnieju</summary><div class="sub-content"><p class="section-help">Wybierz liczbę uczestników. Utworzenie od nowa zastąpi obecną fazę grupową i wyniki.</p><div class="field"><label>LICZBA DRUŻYN</label><select id="tournamentTeamCount"><option value="8">8 drużyn · 2 grupy</option><option value="12">12 drużyn · 3 grupy</option><option value="16">16 drużyn · 4 grupy</option><option value="32">32 drużyny · 8 grup</option></select></div><button class="btn" id="generateGroups">UTWÓRZ / ZRESETUJ FAZĘ GRUPOWĄ</button></div></details><details class="sub-accordion"><summary>Przydział drużyn do grup</summary><div class="sub-content"><p class="section-help">Samodzielnie wybierz po 4 zatwierdzone drużyny do każdej grupy. Jedna drużyna może trafić tylko do jednej grupy. Zapisanie przydziału utworzy mecze grupowe; później możesz ręcznie zmieniać pary i terminy.</p><div class="group-assignment">${teamCards}</div><button class="btn" id="saveGroupAssignments">ZAPISZ PRZYDZIAŁ DRUŻYN</button></div></details></div></details>
 <details class="tourney-accordion"><summary><span>2.</span><span>PARY I TERMINARZ<small>Dobór przeciwników, daty i godziny spotkań</small></span></summary><div class="tourney-content"><p class="section-help">Rozwiń wybraną grupę. Każda para może mieć własny termin, a pary można zmieniać niezależnie.</p>${matchGroups}</div></details>
 <details class="tourney-accordion"><summary><span>3.</span><span>WYNIKI I TABELE<small>Wyniki dwóch map, automatyczne naliczanie i ręczna edycja statystyk</small></span></summary><div class="tourney-content"><p class="section-help">Wyniki meczów automatycznie przeliczają punkty i rundy. Ręczna edycja statystyk jest dostępna przy każdej drużynie.</p>${groupTables}</div></details>
 <details class="tourney-accordion"><summary><span>4.</span><span>FAZA PUCHAROWA<small>Automatyczna drabinka i mecze BO3</small></span></summary><div class="tourney-content"><p class="section-help">Po zakończeniu grup system tworzy pary automatycznie. Administrator ustawia terminy i wpisuje wyniki BO3.</p>${renderPlayoffAdmin(groups)}<div class="match-actions" style="margin-top:14px">${tournamentState.playoffs?.length?'<button class="btn ghost" id="reopenGroupStage">COFNIJ ZAKOŃCZENIE FAZY GRUPOWEJ</button>':''}${tournamentState.playoffs?.length&&!tournamentState.playoffsClosed?`<button class="btn" id="closePlayoffStage" ${tournamentState.playoffs.some(m=>!m.played||!m.winnerId)?'disabled':''}>ZAKOŃCZ FAZĘ PUCHAROWĄ</button>`:''}${!tournamentState.playoffs?.length?`<button class="btn" id="finishGroupStage" ${!canFinishGroupStage()?'disabled':''}>ZAKOŃCZ FAZĘ GRUPOWĄ I UTWÓRZ DRABINKĘ</button>`:''}</div>${tournamentState.playoffsClosed?`<details class="sub-accordion" open><summary>KLASYFIKACJA KOŃCOWA</summary><div class="sub-content"><ol>${(tournamentState.finalStandings||[]).map(r=>`<li><b>${r.place}. ${safe(r.name)}</b></li>`).join('')}</ol><button class="btn ghost" id="editFinalStandings">PODMIEŃ DANE KLASYFIKACJI</button></div></details>`:''}</div></details>
 <details class="tourney-accordion"><summary><span>5.</span><span>STATYSTYKI TURNIEJOWE<small>MVP, głosy publiczności i klasyfikacja map</small></span></summary><div class="tourney-content"><p class="section-help">Wyniki MVP i głosy publiczności wpisujesz niezależnie od konkretnych meczów — kolejne wpisy są dodawane do łącznej sumy. Mapy są automatycznie dopisywane i zliczane po zapisaniu wyników meczów. Obrazki możesz uzupełnić ręcznie, a nazwy i liczbę rozegranych map nadal możesz edytować.</p><details class="sub-accordion" open><summary>KLASYFIKACJA MAP</summary><div class="sub-content"><p class="section-help">Każda mapa jest dopisywana automatycznie z wyników meczów. Możesz uzupełnić obrazek i ręcznie skorygować nazwę lub liczbę rozegranych razy.</p><div class="map-admin-list">${(tournamentState.mapStats||[]).map((m,i)=>`<div class="map-admin-row"><img src="${safe(m.image||'')}" alt="${safe(m.name)}"><b>${safe(m.name)}</b><span>${Number(m.count)||0} razy</span><button class="smallbtn" data-edit-map="${i}">EDYTUJ</button><button class="smallbtn" data-delete-map="${i}">USUŃ</button></div>`).join('')||'<p class="note">Nie dodano jeszcze map.</p>'}</div><div class="match-actions"><button class="btn" id="addMapStat">DODAJ MAPĘ</button><button class="smallbtn danger" id="resetMapStats">RESETUJ MAPY</button></div></div></details><details class="sub-accordion" open><summary>KLASYFIKACJA MVP</summary><div class="sub-content"><p class="section-help">Wpisuj zdobyte MVP niezależnie od konkretnych meczów. Każdy kolejny wpis zostanie dodany do łącznej sumy zawodnika.</p><div class="field"><label for="mvpPlayerNick">NICK ZAWODNIKA</label><input id="mvpPlayerNick" type="text" placeholder="Wpisz nick zawodnika" autocomplete="off"></div><div class="field"><label for="mvpAddCount">ILE MVP DODAĆ?</label><input id="mvpAddCount" type="number" min="1" step="1" placeholder="Np. 3"></div><button class="btn" id="addMvpEntries" type="button">DODAJ MVP</button><div class="stats-admin-list" style="margin-top:12px">${buildPlayerTotals('mvp').map(x=>`<div class="map-admin-row"><b>${safe(x.player)}</b><span>${x.count} MVP</span><button class="smallbtn" data-edit-player="mvp" data-player="${safe(x.player)}">EDYTUJ</button><button class="smallbtn danger" data-delete-player="mvp" data-player="${safe(x.player)}">USUŃ</button></div>`).join('')||'<p class="note">Brak wpisanych MVP.</p>'}</div><div class="match-actions"><button class="smallbtn danger" id="resetMvpStats">RESETUJ MVP</button></div></div></details><details class="sub-accordion"><summary>NAGRODA PUBLICZNOŚCI</summary><div class="sub-content"><p class="section-help">Głosowanie odbywa się na czacie Twitcha. Wpisuj wyniki niezależnie od konkretnych meczów — kolejne wpisy będą dodawane do sumy.</p><div class="field"><label for="audiencePlayerNick">NICK ZAWODNIKA, KTÓRY OTRZYMAŁ GŁOSY</label><input id="audiencePlayerNick" type="text" placeholder="Wpisz nick zawodnika" autocomplete="off"></div><div class="field"><label for="audienceAddCount">ILOŚĆ PUNKTÓW DO DODANIA</label><input id="audienceAddCount" type="number" min="1" step="1" placeholder="Np. 5"></div><button class="btn" id="addAudienceEntries" type="button">DODAJ GŁOSY</button><div class="stats-admin-list" style="margin-top:12px">${buildPlayerTotals('audience').map(x=>`<div class="map-admin-row"><b>${safe(x.player)}</b><span>${x.count} pkt.</span><button class="smallbtn" data-edit-player="audience" data-player="${safe(x.player)}">EDYTUJ</button><button class="smallbtn danger" data-delete-player="audience" data-player="${safe(x.player)}">USUŃ</button></div>`).join('')||'<p class="note">Brak wpisanych głosów.</p>'}</div><div class="match-actions"><button class="smallbtn danger" id="resetAudienceStats">RESETUJ PUNKTY</button></div><p><b>Lider:</b> ${buildPlayerTotals('audience')[0]?safe(buildPlayerTotals('audience')[0].player):'Nieustalony'}</p></div></details></div></details>`;
}
function renderTournamentAdminPreservingDetails(){
 const root=document.getElementById('tournamentAdmin');
 const openDetails=root?[...root.querySelectorAll('details')].map((el,index)=>el.open?index:-1).filter(index=>index>=0):[];
 renderTournamentAdmin();
 const updatedRoot=document.getElementById('tournamentAdmin');
 if(updatedRoot){const details=[...updatedRoot.querySelectorAll('details')];openDetails.forEach(index=>{if(details[index])details[index].open=true;});}
}
function rebuildMvpAwards(){const counts={};[...(tournamentState.matches||[]),...(tournamentState.playoffs||[])].forEach(m=>(m.mvpPlayers||[]).forEach(player=>{const key=player.trim().toLowerCase();if(!key)return;if(!counts[key])counts[key]={player:player.trim(),team:'',count:0};counts[key].count++;}));tournamentState.mvpAwards=Object.values(counts);}
async function editMvpAwards(){const list=Array.isArray(tournamentState.mvpAwards)?[...tournamentState.mvpAwards]:[];const player=await uiPrompt('Nick zawodnika MVP:', '');if(player===null)return;if(!player.trim())throw new Error('Podaj nick zawodnika.');const team=await uiPrompt('Nazwa drużyny (opcjonalnie):','')||'';const countText=await uiPrompt('Łączna liczba MVP rund dla tego zawodnika:',String(list.find(x=>x.player.toLowerCase()===player.trim().toLowerCase())?.count||1));if(countText===null)return;const count=Number(countText);if(!Number.isInteger(count)||count<1)throw new Error('Liczba MVP musi być dodatnią liczbą całkowitą.');const existing=list.findIndex(x=>x.player.toLowerCase()===player.trim().toLowerCase());const row={player:player.trim(),team:team.trim(),count};if(existing>=0)list[existing]=row;else list.push(row);tournamentState.mvpAwards=list;await saveTournament();renderTournamentAdmin();say($('#tournamentStatus'),'Zapisano klasyfikację MVP.','ok');}
async function editAudienceWinner(){const value=await uiPrompt('Zwycięzca nagrody publiczności (głosowanie na Twitchu):',tournamentState.audienceWinner||'');if(value===null)return;tournamentState.audienceWinner=value.trim();await saveTournament();renderTournamentAdminPreservingDetails();say($('#tournamentStatus'),'Zapisano zwycięzcę nagrody publiczności.','ok');}
function refreshGroupTeamOptions(){
 const selects=[...document.querySelectorAll("#tournamentAdmin .group-team-select")];
 const chosen=selects.map(s=>s.value).filter(Boolean);
 selects.forEach(select=>{
  const current=select.value;
  const usedByOthers=new Set(selects.filter(other=>other!==select).map(other=>other.value).filter(Boolean));
  select.innerHTML='<option value="">— wybierz zatwierdzoną drużynę —</option>'+approvedTournamentTeams.filter(team=>!usedByOthers.has(team.id)||team.id===current).map(team=>`<option value="${safe(team.id)}">${safe(team.name)}</option>`).join("");
  select.value=current;
 });
}
$("#tournamentAdmin").addEventListener("change",e=>{if(e.target.matches(".group-team-select"))refreshGroupTeamOptions()});
async function generateTournamentGroups(){try{const count=Number($("#tournamentTeamCount").value);if(![8,12,16,32].includes(count))throw new Error("Wybierz 8, 12, 16 albo 32 drużyny.");const groupCount=count/4;if(!await uiConfirm(`Utworzyć ${groupCount} pustych grup? Drużyny przypiszesz ręcznie. Obecna faza grupowa, terminarz, wyniki i drabinka zostaną zastąpione. Pozostałe statystyki turniejowe zostaną zachowane.`))return;const preserved={mapStats:tournamentState.mapStats||[],mvpAwards:tournamentState.mvpAwards||[],mvpEntries:tournamentState.mvpEntries||[],audienceEntries:tournamentState.audienceEntries||[],audienceWinner:tournamentState.audienceWinner||""};tournamentState={...tournamentState,...preserved,teamCount:count,groups:[],matches:[],standingsOverrides:{},playoffs:[],playoffsClosed:false,finalStandings:[]};for(let i=0;i<groupCount;i++)tournamentState.groups.push({name:"Grupa "+String.fromCharCode(65+i),teams:[]});await saveTournament();renderTournamentAdmin();say($("#tournamentStatus"),`Utworzono ${groupCount} puste grupy. Teraz ręcznie przypisz do nich drużyny i zapisz zmiany.`,"ok")}catch(e){say($("#tournamentStatus"),e.message,"error")}}
async function saveManualGroupAssignments(){try{if(tournamentState.matches.some(m=>m.played))throw new Error("Nie można zmienić grup po wpisaniu wyników. Najpierw usuń wyniki meczów.");const used=new Set();const next=[];for(const g of tournamentState.groups){const selects=[...document.querySelectorAll(`.group-team-select[data-group="${CSS.escape(g.name)}"]`)];const ids=selects.map(x=>x.value).filter(Boolean);if(ids.length!==4)throw new Error(`${g.name}: wybierz dokładnie 4 drużyny.`);for(const id of ids){if(used.has(id))throw new Error("Ta sama drużyna została przypisana więcej niż raz.");used.add(id)}next.push({...g,teams:ids.map(id=>approvedTournamentTeams.find(t=>t.id===id)).filter(Boolean)})}if(used.size!==tournamentState.teamCount)throw new Error(`Przypisano ${used.size} drużyn. Wymagane: ${tournamentState.teamCount}.`);if(!await uiConfirm("Zapisać przydział? Dotychczasowy terminarz i niewprowadzone wyniki meczów zostaną przebudowane."))return;tournamentState.groups=next;tournamentState.matches=[];let no=1;tournamentState.groups.forEach(g=>{for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)tournamentState.matches.push({id:"gm"+Date.now()+"_"+no,number:no++,stage:"group",group:g.name,team1Id:g.teams[i].id,team1:g.teams[i].name,team2Id:g.teams[j].id,team2:g.teams[j].name,maps:[{a:null,b:null},{a:null,b:null}],played:false})});tournamentState.standingsOverrides={};await saveTournament();renderTournamentAdmin();say($("#tournamentStatus"),"Zapisano ręczny przydział drużyn i utworzono terminarz.","ok")}catch(e){say($("#tournamentStatus"),e.message,"error")}}

function openGroupPairEditor(match,group){
 document.getElementById("groupPairEditor")?.remove();
 const options=group.teams.map(t=>`<option value="${safe(t.id)}">${safe(t.name)}</option>`).join("");
 const wrap=document.createElement("div");wrap.id="groupPairEditor";wrap.style.cssText="position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.78);display:flex;align-items:center;justify-content:center;padding:18px";
 wrap.innerHTML=`<div style="width:min(100%,480px);background:#111827;border:1px solid #39465a;border-radius:16px;padding:22px;box-shadow:0 20px 70px #000"><h3 style="margin:0 0 6px;color:#fff">EDYCJA PARY — ${safe(group.name)}</h3><p style="color:#aab5c5;margin:0 0 18px">Wybierz dwie drużyny z listy przypisanych do tej grupy.</p><div class="field"><label for="pairTeamOne">PIERWSZA DRUŻYNA</label><select id="pairTeamOne" style="width:100%"><option value="">— wybierz drużynę —</option>${options}</select></div><div class="field" style="margin-top:12px"><label for="pairTeamTwo">DRUGA DRUŻYNA</label><select id="pairTeamTwo" style="width:100%"><option value="">— wybierz drużynę —</option>${options}</select></div><div style="display:flex;gap:10px;justify-content:flex-end;margin-top:20px"><button type="button" class="btn ghost" id="cancelGroupPair">ANULUJ</button><button type="button" class="btn" id="saveGroupPair">ZAPISZ PARĘ</button></div></div>`;
 document.body.appendChild(wrap);
 const one=wrap.querySelector("#pairTeamOne"),two=wrap.querySelector("#pairTeamTwo");one.value=match.team1Id||"";two.value=match.team2Id||"";
 function sync(){[...one.options].forEach(o=>{if(o.value)o.disabled=o.value===two.value});[...two.options].forEach(o=>{if(o.value)o.disabled=o.value===one.value})}one.addEventListener("change",sync);two.addEventListener("change",sync);sync();
 wrap.querySelector("#cancelGroupPair").addEventListener("click",()=>wrap.remove());
 wrap.addEventListener("click",e=>{if(e.target===wrap)wrap.remove()});
 wrap.querySelector("#saveGroupPair").addEventListener("click",async()=>{try{const t1=group.teams.find(t=>t.id===one.value),t2=group.teams.find(t=>t.id===two.value);if(!t1||!t2)throw new Error("Wybierz obie drużyny.");if(t1.id===t2.id)throw new Error("Drużyny muszą być różne.");if(t1.id===match.team1Id&&t2.id===match.team2Id){wrap.remove();return;}if(!await uiConfirm(`Ustawić mecz ${group.name}: ${t1.name} vs ${t2.name}? Dotychczasowy wynik tego meczu zostanie wyczyszczony.`))return;for(const id of [match.team1Id,match.team2Id,t1.id,t2.id])delete tournamentState.standingsOverrides[id];match.team1Id=t1.id;match.team1=t1.name;match.team2Id=t2.id;match.team2=t2.name;match.maps=[{a:null,b:null},{a:null,b:null}];match.played=false;await saveTournament();wrap.remove();renderTournamentAdmin();say($("#tournamentStatus"),"Zmieniono parę drużyn. Możesz teraz wpisać wynik.","ok");}catch(err){say($("#tournamentStatus"),err.message,"error")}});
}

async function toggleTournamentRegistration(){
 if(!registrationConfig)throw new Error("Nie udało się pobrać aktualnego statusu zapisów.");
 const nextOpen=!registrationConfig.is_open;
 const action=nextOpen?"włączyć":"wyłączyć";
 if(!await uiConfirm(`Czy na pewno chcesz ${action} zapisy do turnieju?`))return;
 const {data,error}=await db.from("tournament_registration")
   .update({is_open:nextOpen,manual_override:true})
   .eq("id",1)
   .select("id,is_open,closes_at,manual_override")
   .single();
 if(error)throw error;
 registrationConfig=data;
 renderTournamentAdmin();
 say($("#tournamentStatus"),nextOpen?"Zapisy zostały włączone.":"Zapisy zostały wyłączone.","ok");
}
$("#tournamentAdmin").addEventListener("click",async e=>{try{
 if(e.target.closest("#toggleRegistration")){await toggleTournamentRegistration();return}
 if(e.target.closest("#generateGroups")){await generateTournamentGroups();return}
 if(e.target.closest("#saveGroupAssignments")){await saveManualGroupAssignments();return}
 if(e.target.closest("#finishGroupStage")){await finishGroupStage();return}
 if(e.target.closest("#reopenGroupStage")){await reopenGroupStage();return}
 if(e.target.closest("#closePlayoffStage")){await closePlayoffStage();return}
 if(e.target.closest("#editFinalStandings")){await editFinalStandings();return}
 if(e.target.closest("#addMapStat")){await editMapStat(null);return}
 const emap=e.target.closest('[data-edit-map]');if(emap){await editMapStat(Number(emap.dataset.editMap));return}
 const dmap=e.target.closest('[data-delete-map]');if(dmap){if(!await uiConfirm('Usunąć tę mapę z klasyfikacji?'))return;tournamentState.mapStats.splice(Number(dmap.dataset.deleteMap),1);await saveTournament();renderTournamentAdmin();return}
 if(e.target.closest('#addMvpEntries')){await addPlayerCountFromForm('mvp');return}
 if(e.target.closest('#addAudienceEntries')){await addPlayerCountFromForm('audience');return}
  const ep=e.target.closest('[data-edit-player]');if(ep){await editPlayerTotal(ep.dataset.editPlayer,ep.dataset.player);return}
  const dp=e.target.closest('[data-delete-player]');if(dp){await deletePlayerTotal(dp.dataset.deletePlayer,dp.dataset.player);return}
  if(e.target.closest('#resetMvpStats')){await resetStats('mvp');return}
  if(e.target.closest('#resetAudienceStats')){await resetStats('audience');return}
  if(e.target.closest('#resetMapStats')){await resetMapStats();return}
 if(e.target.closest("#editMvpAwards")){await editMvpAwards();return}
 if(e.target.closest("#editAudienceWinner")){await editAudienceWinner();return}
 if(e.target.closest("#editThirdPlaceQualifiers")){await editThirdPlaceQualifiers();return}
 if(e.target.closest("#toggleBracketPreview")){const preview=$("#adminBracketPreview");if(preview)preview.hidden=!preview.hidden;return}
 const pdate=e.target.closest("[data-playoff-date]");if(pdate){if(tournamentState.playoffsClosed)throw new Error('Faza pucharowa jest zamknięta.');const m=tournamentState.playoffs.find(x=>x.id===pdate.dataset.playoffDate);if(m)await editPlayoffDate(m);return}
 const pscore=e.target.closest("[data-playoff-score]");if(pscore){if(tournamentState.playoffsClosed)throw new Error('Faza pucharowa jest zamknięta.');const m=tournamentState.playoffs.find(x=>x.id===pscore.dataset.playoffScore);if(m)await editPlayoffScore(m);return}
 const resetPlayoff=e.target.closest("[data-reset-playoff-result]");if(resetPlayoff){const m=tournamentState.playoffs.find(x=>x.id===resetPlayoff.dataset.resetPlayoffResult);if(m)await resetPlayoffMatchResult(m);return}
 const resetGroup=e.target.closest("[data-reset-group-result]");if(resetGroup){const m=tournamentState.matches.find(x=>x.id===resetGroup.dataset.resetGroupResult);if(m)await resetGroupMatchResult(m);return}
 const move=e.target.closest("[data-move-team]");if(move){const teamId=move.dataset.moveTeam;const from=tournamentState.groups.find(g=>g.teams.some(t=>t.id===teamId));const team=from?.teams.find(t=>t.id===teamId);if(!team)return;if(tournamentState.matches.some(m=>m.played))throw new Error("Nie można zmieniać grup po wpisaniu wyników. Najpierw usuń wyniki meczów.");const choices=tournamentState.groups.map((g,i)=>`${i+1}. ${g.name} (${g.teams.length}/4)`).join("\n");const answer=await uiPrompt("Przenieś "+team.name+" do grupy:\n"+choices,String(tournamentState.groups.indexOf(from)+1));if(answer===null)return;const idx=Number(answer)-1;const target=tournamentState.groups[idx];if(!target||idx<0)throw new Error("Nieprawidłowa grupa.");if(target===from)return;if(target.teams.length>=4)throw new Error("Ta grupa ma już 4 drużyny.");from.teams=from.teams.filter(t=>t.id!==teamId);target.teams.push(team);tournamentState.matches=tournamentState.matches.filter(m=>m.group!==from.name&&m.group!==target.name);let no=1;tournamentState.groups.forEach(g=>{for(let i=0;i<g.teams.length;i++)for(let j=i+1;j<g.teams.length;j++)tournamentState.matches.push({id:"gm"+Date.now()+"_"+no,number:no++,stage:"group",group:g.name,team1Id:g.teams[i].id,team1:g.teams[i].name,team2Id:g.teams[j].id,team2:g.teams[j].name,maps:[{a:null,b:null},{a:null,b:null}],played:false})});await saveTournament();renderTournamentAdmin();say($("#tournamentStatus"),"Zmieniono przydział drużyny i zaktualizowano terminarz.","ok");return}
 const dateBtn=e.target.closest("[data-edit-date]");if(dateBtn){const m=tournamentState.matches.find(x=>x.id===dateBtn.dataset.editDate);if(!m)return;const dateInput=await uiPrompt("Data meczu (RRRR-MM-DD):",m.date||"");if(dateInput===null)return;const date=normalizeMatchDate(dateInput);const timeInput=await uiPrompt("Godzina meczu (HH:MM):",m.time||"");if(timeInput===null)return;const time=String(timeInput).trim();if(time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw new Error("Podaj godzinę w formacie HH:MM.");m.date=date;m.time=time;await saveTournament();renderTournamentAdmin();say($("#tournamentStatus"),"Zapisano termin meczu.","ok");return}
 const pb=e.target.closest("[data-edit-pair]");if(pb){const m=tournamentState.matches.find(x=>x.id===pb.dataset.editPair);if(!m)return;const g=tournamentState.groups.find(x=>x.name===m.group);if(!g)throw new Error("Nie znaleziono grupy tego meczu.");if(!g.teams||g.teams.length<2)throw new Error("W tej grupie muszą być co najmniej dwie przypisane drużyny.");openGroupPairEditor(m,g);return}const mb=e.target.closest("[data-edit-match]");if(mb){const m=tournamentState.matches.find(x=>x.id===mb.dataset.editMatch);if(!m)return;const m1=m.maps?.[0]||{},m2=m.maps?.[1]||{};const a=await uiPrompt("Mapa 1 — rundy "+m.team1+":",m1.a??"");if(a===null)return;const b=await uiPrompt("Mapa 1 — rundy "+m.team2+":",m1.b??"");if(b===null)return;const c=await uiPrompt("Mapa 2 — rundy "+m.team1+":",m2.a??"");if(c===null)return;const d=await uiPrompt("Mapa 2 — rundy "+m.team2+":",m2.b??"");if(d===null)return;const vals=[a,b,c,d].map(x=>x.trim()===""?null:Number(x));if(vals.some(x=>x===null||!Number.isInteger(x)||x<0))throw new Error("Wpisz nieujemne całkowite wyniki wszystkich map.");const map1=await uiPrompt('Nazwa mapy 1 (np. Mirage, Ancient, Dust2):',m.maps?.[0]?.name||'');if(map1===null)return;const map2=await uiPrompt('Nazwa mapy 2 (np. Mirage, Ancient, Dust2):',m.maps?.[1]?.name||'');if(map2===null)return;const nextMaps=[{a:vals[0],b:vals[1],name:map1.trim()},{a:vals[2],b:vals[3],name:map2.trim()}];syncMapStatsForMatch(m.maps,nextMaps,m.played===true);m.maps=nextMaps;m.played=true;delete tournamentState.standingsOverrides[m.team1Id];delete tournamentState.standingsOverrides[m.team2Id];await saveTournament();renderTournamentAdmin();say($("#tournamentStatus"),"Wynik meczu zapisany, tabela przeliczona.","ok");return}
 const sb=e.target.closest("[data-edit-standing]");if(sb){const id=sb.dataset.editStanding;const row=groupStats().flatMap(g=>g.rows).find(r=>r.id===id);if(!row)return;const fields=[['M','Mecze rozegrane'],['W','Wygrane'],['R','Remisy'],['P','Porażki'],['rf','Rundy wygrane'],['ra','Rundy przegrane'],['Pkt','Punkty']];const o={};for(const [k,label] of fields){const v=await uiPrompt(label+":",row[k]);if(v===null)return;if(!Number.isInteger(Number(v))||Number(v)<0)throw new Error("Wartości muszą być nieujemnymi liczbami całkowitymi.");o[k]=Number(v)}tournamentState.standingsOverrides[id]=o;await saveTournament();renderTournamentAdmin();say($("#tournamentStatus"),"Statystyki tabeli zostały ręcznie poprawione.","ok")}
 }catch(err){say($("#tournamentStatus"),err.message,"error")}});
