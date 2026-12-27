/* Publiczny renderer turnieju. Wymaga supabase-config.js oraz Supabase JS v2. */
(()=>{
 const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const freshFetch=(input,init={})=>fetch(input,{...init,cache:'no-store'});
 const db=window.supabase?.createClient(window.SUPABASE_URL,window.SUPABASE_PUBLISHABLE_KEY,{global:{fetch:freshFetch}});
 const root=document.getElementById('tournamentPublic'); if(!db||!root)return;
 const fmt=n=>Number.isFinite(+n)?+n:0;
 const pageKind=location.pathname.toLowerCase().endsWith('bracket.html')?'bracket':'results';
 let teamLogosById={},teamLogosByName={},teamNamesById=Object.create(null);
 const currentTeamName=(id,fallback)=>id!=null&&teamNamesById[String(id)]?teamNamesById[String(id)]:(fallback||'');
 const syncNames=state=>{(state.groups||[]).forEach(g=>(g.teams||[]).forEach(t=>{t.name=currentTeamName(t.id,t.name)}));(state.matches||[]).forEach(m=>{m.team1=currentTeamName(m.team1Id,m.team1);m.team2=currentTeamName(m.team2Id,m.team2)});(state.playoffs||[]).forEach(m=>{m.team1=currentTeamName(m.team1Id,m.team1);m.team2=currentTeamName(m.team2Id,m.team2);m.winnerName=currentTeamName(m.winnerId,m.winnerName);m.loserName=currentTeamName(m.loserId,m.loserName)});(state.finalStandings||[]).forEach(r=>{r.name=currentTeamName(r.teamId||r.id,r.name)});return state;};
 const teamLogo=(id,name)=>{const url=teamLogosById[id]||teamLogosByName[String(name||'').trim().toLocaleLowerCase('pl-PL')];return url?`<img class="table-team-logo" src="${safe(url)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">`:`<span class="table-team-logo-placeholder">${safe(String(name||'?').slice(0,1).toUpperCase())}</span>`};
 const teamCell=(id,name)=>`<span class="table-team-cell">${teamLogo(id,name)}<span>${safe(name)}</span></span>`;
 const mapNamesLine=m=>{const names=[...new Set((m.maps||[]).map(x=>String(x?.name||'').trim()).filter(Boolean))];return names.length?`<small class="result-map-names">MAPY: ${names.map(safe).join(' · ')}</small>`:''};
 function calc(state){return (state.groups||[]).map(g=>{const rows=g.teams.map(t=>({id:t.id,name:t.name,M:0,W:0,R:0,P:0,rf:0,ra:0,Pkt:0}));
  (state.matches||[]).filter(m=>m.group===g.name&&m.played).forEach(m=>{const a=rows.find(x=>x.id===m.team1Id),b=rows.find(x=>x.id===m.team2Id);if(!a||!b)return;a.M++;b.M++;const mapsA=(m.maps||[]).filter(x=>x.a!==null&&x.b!==null).reduce((s,x)=>s+(x.a>x.b?1:0),0);const mapsB=(m.maps||[]).filter(x=>x.a!==null&&x.b!==null).reduce((s,x)=>s+(x.b>x.a?1:0),0);if(mapsA>mapsB){a.W++;b.P++}else if(mapsB>mapsA){b.W++;a.P++}else{a.R++;b.R++}a.Pkt+=mapsA;b.Pkt+=mapsB;(m.maps||[]).forEach(x=>{a.rf+=fmt(x.a);a.ra+=fmt(x.b);b.rf+=fmt(x.b);b.ra+=fmt(x.a)})});
  rows.forEach(r=>{r.diff=r.rf-r.ra;const o=state.standingsOverrides?.[r.id];if(o){['M','W','R','P','rf','ra','Pkt'].forEach(k=>{if(o[k]!==undefined&&o[k]!==null)r[k]=fmt(o[k])});r.diff=r.rf-r.ra}});
  rows.sort((a,b)=>b.Pkt-a.Pkt||b.diff-a.diff||b.rf-a.rf||a.name.localeCompare(b.name,'pl'));return {name:g.name,rows};});}
 function render(state){
  const groups=calc(state);
  let html='';
  const playoffMatches=Array.isArray(state.playoffs)?state.playoffs:[];
  const finalStandings=Array.isArray(state.finalStandings)?state.finalStandings:[];
  const labels={R16:'1/8 FINAŁU',QF:'ĆWIERĆFINAŁY',SF:'PÓŁFINAŁY',FINAL:'WIELKI FINAŁ',THIRD:'MECZ O 3. MIEJSCE'};
  const order=['R16','QF','SF','THIRD','FINAL'];

  if(pageKind==='bracket'){
   html+='<div class="public-playoffs">';
   html+='<div class="head"><div><div class="eyebrow">DECYDUJĄCE MECZE</div><h2>FAZA PUCHAROWA</h2><p>Drabinka turniejowa · BO3</p></div></div>';

   // Terminarz i układ 12-zespołowej drabinki są widoczne od razu.
   // Nazwy drużyn są tylko oznaczeniami miejsc/ścieżek i zostaną zastąpione
   // rzeczywistymi zespołami pobranymi z bazy po zamknięciu fazy grupowej.
   const planned={
    QF:[
     {index:1,team1:'A1',team2:'B3 / C3',date:'14.12.2026',time:'21:20'},
     {index:2,team1:'C1',team2:'A2',date:'15.12.2026',time:'20:00'},
     {index:3,team1:'B1',team2:'A3 / C3',date:'15.12.2026',time:'21:30'},
     {index:4,team1:'B2',team2:'C2',date:'16.12.2026',time:'21:20'}
    ],
    SF:[
     {index:1,team1:'Zwycięzca ćwierćfinału nr 1',team2:'Zwycięzca ćwierćfinału nr 2',date:'20.12.2026',time:'21:00'},
     {index:2,team1:'Zwycięzca ćwierćfinału nr 3',team2:'Zwycięzca ćwierćfinału nr 4',date:'21.12.2026',time:'21:00'}
    ],
    THIRD:[
     {index:1,team1:'Przegrany półfinału nr 1',team2:'Przegrany półfinału nr 2',date:'22.12.2026',time:'21:00'}
    ],
    FINAL:[
     {index:1,team1:'Zwycięzca półfinału nr 1',team2:'Zwycięzca półfinału nr 2',date:'27.12.2026',time:'21:00'}
    ]
   };
   const byKey=(r,i)=>planned[r]?.find(m=>Number(m.index)===Number(i))||{};
   const liveMatches=playoffMatches.length>0;
   const displayMatches=Object.entries(planned).flatMap(([round,items])=>items.map(plan=>{
    const actual=playoffMatches.find(m=>m.round===round&&Number(m.index)===Number(plan.index));
    return actual
     ? {...plan,...actual,date:actual.date||plan.date,time:actual.time||plan.time}
     : {...plan,round,maps:[]};
   }));

   const roundMatches=r=>displayMatches.filter(m=>m.round===r).sort((a,b)=>(a.index||0)-(b.index||0));
   const has=r=>roundMatches(r).length>0;
   const matchCard=(m,r,i)=>{
    const score=(m.maps||[]).filter(x=>x&&x.a!==null&&x.b!==null).map(x=>`${x.a}:${x.b}`).join(' / ');
    const team1=m.team1||'Oczekuje na drużynę',team2=m.team2||'Oczekuje na drużynę';
    return `<article class="bracket-match"><small>${labels[r]} ${i+1}${m.date?' · '+safe(m.date+' '+(m.time||'')):''}</small><div class="bracket-slot">${teamCell(m.team1Id,team1)}<strong>${m.winnerId===m.team1Id&&m.winnerId?'AWANS':''}</strong></div><div class="bracket-slot">${teamCell(m.team2Id,team2)}<strong>${m.winnerId===m.team2Id&&m.winnerId?'AWANS':''}</strong></div><div class="bracket-match-score">${score||'—'}${mapNamesLine(m)}</div></article>`;
   };
   const roundCol=(r,side)=>{
    const arr=roundMatches(r),half=Math.ceil(arr.length/2),chosen=side==='left'?arr.slice(0,half):arr.slice(half);
    return `<section class="bracket-column bracket-${r.toLowerCase()} bracket-${side}"><h3>${labels[r]}</h3>${chosen.map(m=>matchCard(m,r,arr.indexOf(m))).join('')}</section>`;
   };
   html+='<div class="bracket-layout">';
   if(has('R16'))html+=roundCol('R16','left');
   if(has('QF'))html+=roundCol('QF','left');
   if(has('SF'))html+=roundCol('SF','left');
   html+=`<section class="bracket-column bracket-final"><h3>WIELKI FINAŁ</h3>${roundMatches('FINAL').map((m,i)=>matchCard(m,'FINAL',i)).join('')}${has('THIRD')?roundMatches('THIRD').map((m,i)=>matchCard(m,'THIRD',i)).join(''):(has('SF')?'<article class="bracket-match bracket-third"><small>MECZ O 3. MIEJSCE</small><div class="bracket-slot">Przegrany półfinału nr 1</div><div class="bracket-slot">Przegrany półfinału nr 2</div></article>':'')}</section>`;
   if(has('SF'))html+=roundCol('SF','right');
   if(has('QF'))html+=roundCol('QF','right');
   if(has('R16'))html+=roundCol('R16','right');
   html+='</div>';
   html+='<section class="bracket-schedule"><div class="eyebrow">TERMINARZ</div><h2>TERMINARZ FAZY PUCHAROWEJ</h2><div class="bracket-schedule-grid">';
   order.filter(r=>has(r)).forEach(r=>roundMatches(r).forEach((m,i)=>{
    const score=(m.maps||[]).filter(x=>x&&x.a!==null&&x.b!==null).map(x=>`${x.a}:${x.b}`).join(' / ');
    const isFinal=r==='FINAL';
    html+=`<article class="bracket-schedule-card${isFinal?' schedule-final':''}"><small>${labels[r]} · BO3</small><strong>${safe(m.team1||'Oczekuje')} <span>VS</span> ${safe(m.team2||'Oczekuje')}</strong><small>${safe(m.date||'Termin do ustalenia')} · ${safe(m.time||'—')}</small><b>${liveMatches?'Wynik: '+(score||'—'):'Termin ustalony'}</b></article>`;
   }));
   html+='</div></section>';
   html+='</div>';
   if(state.playoffsClosed&&finalStandings.length){
    html+='<section class="panel final-standings"><div class="eyebrow">OFICJALNE WYNIKI</div><h2>KLASYFIKACJA KOŃCOWA</h2><ol class="final-standings-list">'+finalStandings.slice().sort((a,b)=>a.place-b.place).map(r=>{const qfLoser=(state.playoffs||[]).some(m=>m.round==='QF'&&String(m.loserId)===String(r.teamId||r.id));const label=qfLoser?'5.–8.':(r.placeLabel||(`${fmt(r.place)}.`));return `<li><span class="final-place">${safe(label)}</span><strong>${safe(r.name)}</strong>${r.place===1?'<span class="champion-tag">MISTRZ</span>':''}</li>`;}).join('')+'</ol></section>';
   }
   root.innerHTML=html;
   return;
  }

  // Strona WYNIKI zawiera wyłącznie fazę grupową — bez meczów pucharowych.
  if(!groups.length){root.innerHTML='<div class="panel"><p class="note">Faza grupowa nie została jeszcze skonfigurowana.</p></div>';return;}
  html+='<div class="head"><div><div class="eyebrow">ROZEGRANE SPOTKANIA</div><h2>WYNIKI FAZY GRUPOWEJ</h2><p>Tabele grupowe, rezultaty spotkań i drużyny z awansem.</p></div></div>';
  html+='<h3>TABELE GRUPOWE</h3><div class="group-tables">';
  groups.forEach(g=>{html+=`<div class="panel group-table"><h3>${safe(g.name)}</h3><div class="table-scroll"><table><thead><tr><th>Drużyna</th><th>M</th><th>W</th><th>R</th><th>P</th><th>Rundy</th><th>Pkt</th></tr></thead><tbody>${g.rows.map(r=>`<tr><td>${teamCell(r.id,r.name)}</td><td>${r.M}</td><td>${r.W}</td><td>${r.R}</td><td>${r.P}</td><td>${r.rf}:${r.ra}</td><td><b>${r.Pkt}</b></td></tr>`).join('')}</tbody></table></div><p class="note">${groups.length===3?"Awans: dwie najlepsze drużyny oraz dwie najlepsze drużyny z 3. miejsc.":"Awans: dwie najlepsze drużyny."}</p></div>`});
  if(groups.length===3){
    // Do porównania trzecich miejsc dopuszczamy wyłącznie drużyny, które rozegrały już co najmniej jeden mecz.
    const thirdPlaceRows=groups.map(g=>{const ranked=[...g.rows].sort((a,b)=>b.Pkt-a.Pkt||b.diff-a.diff||b.rf-a.rf||a.name.localeCompare(b.name,'pl'));return ranked[2]&&ranked[2].M>0?{...ranked[2],group:g.name}:null;}).filter(Boolean).sort((a,b)=>b.Pkt-a.Pkt||b.diff-a.diff||b.rf-a.rf||a.name.localeCompare(b.name,'pl'));
    const thirdPlaceBody=thirdPlaceRows.length?thirdPlaceRows.map((r,i)=>`<tr class="${i<2?'third-place-qualified':''}"><td>${teamCell(r.id,r.name)}</td><td>${safe(r.group)}</td><td>${r.M}</td><td>${r.W}</td><td>${r.R}</td><td>${r.P}</td><td>${r.rf}:${r.ra}</td><td><b>${r.Pkt}</b></td></tr>`).join(''):'<tr><td colspan="8" class="note" style="text-align:center;padding:22px">Brak rozegranych meczów — tabela zostanie uzupełniona po pierwszych wynikach.</td></tr>';
    html+=`<div class="panel group-table third-place-table"><h3>TABELA 3. MIEJSC</h3><div class="table-scroll"><table><thead><tr><th>Drużyna</th><th>Gr.</th><th>M</th><th>W</th><th>R</th><th>P</th><th>Rundy</th><th>Pkt</th></tr></thead><tbody>${thirdPlaceBody}</tbody></table></div><p class="note">${thirdPlaceRows.length?'Dwie najlepsze drużyny z 3. miejsc uzyskują awans.':'Drużyny pojawią się tutaj po rozegraniu meczów grupowych.'}</p></div>`;
  }
  html+='</div>';
  const groupMatches=(state.matches||[]).filter(m=>m.stage==='group'||m.group);
  const matchGroups=[];
  const addMatchGroup=name=>{if(!matchGroups.some(g=>g.name===name))matchGroups.push({name,matches:[]});};
  (state.groups||[]).forEach(g=>addMatchGroup(String(g.name||'FAZA GRUPOWA')));
  groupMatches.forEach(m=>addMatchGroup(String(m.group||'FAZA GRUPOWA')));
  matchGroups.forEach(g=>{g.matches=groupMatches.filter(m=>String(m.group||'FAZA GRUPOWA')===g.name);});

  html+='<style>.third-place-qualified{background:rgba(255,173,36,.07)}.third-place-qualified td:first-child:after{content:"AWANS";display:inline-block;margin-left:8px;padding:2px 5px;border:1px solid rgba(255,173,36,.45);border-radius:3px;color:#ffad24;font-size:9px;font-weight:800;vertical-align:middle}.group-matches{display:grid;gap:18px}.group-matches-panel{padding:18px 20px;margin:0}.group-matches-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,.09)}.group-matches-heading h3{margin:3px 0 0;font-size:18px;letter-spacing:.08em;text-transform:uppercase}.group-matches-heading>small{color:var(--muted,#999);white-space:nowrap}.group-matches-panel .results{display:grid;grid-template-columns:minmax(0,1fr);gap:9px;width:100%}.group-matches-panel .result{display:flex;align-items:center;justify-content:space-between;gap:20px;width:calc(100% - 16px);min-width:0;min-height:82px;box-sizing:border-box;border:1px solid rgba(255,255,255,.12)!important;border-radius:7px!important;margin:8px!important;padding:20px 18px!important;overflow:visible;line-height:1.6;background:#19191f!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.025)}.group-matches-panel .result>div:first-child{flex:1;min-width:0}.group-matches-panel .result-teams{display:flex;align-items:center;gap:9px;flex-wrap:wrap;min-width:0;margin-top:0;overflow:visible;line-height:1.45}.group-matches-panel .table-team-cell{display:inline-flex!important;align-items:center!important;gap:8px;min-width:0;overflow:visible;line-height:1.45}.group-matches-panel .table-team-cell>span{display:inline-block;line-height:1.6;padding:2px 0;overflow:visible}.group-matches-panel img.table-team-logo,.group-matches-panel .table-team-logo{display:block!important;width:28px!important;height:28px!important;min-width:28px!important;min-height:28px!important;max-width:28px!important;max-height:28px!important;object-fit:cover;flex:0 0 28px;border-radius:5px;overflow:visible}.group-matches-panel .table-team-logo-placeholder{display:inline-flex!important;align-items:center;justify-content:center;width:28px;height:28px;min-width:28px;flex:0 0 28px;line-height:1}.group-matches-panel .result-scoreblock{flex:0 0 auto;max-width:42%;min-width:130px;display:flex;flex-direction:column;align-items:flex-end;gap:3px;text-align:right}.group-matches-panel .result-scoreblock .result-scheduled-date{display:block;max-width:100%;font-family:Oswald,sans-serif!important;font-size:16px!important;font-weight:800!important;color:#f2b233!important;white-space:normal;line-height:1.6;padding:3px 0;text-transform:uppercase;letter-spacing:.02em;overflow:visible}.group-matches-panel .result-match-date{font-size:10px;color:var(--muted,#aaa);margin:2px 0 0}.group-matches-panel .result:first-child{padding-top:18px}.group-matches-panel .result:last-child{padding-bottom:18px;border-bottom:1px solid rgba(255,255,255,.10)!important}@media(max-width:650px){.group-matches-panel .result{align-items:flex-start;flex-direction:column;gap:8px}.group-matches-panel .result-scoreblock{max-width:100%;min-width:0;align-items:flex-start;text-align:left}.group-matches-panel .result-scheduled-date{font-size:12px}}</style>';
  html+='<h3 style="margin-top:28px">MECZE GRUPOWE</h3><div class="group-matches">';
  matchGroups.filter(g=>g.matches.length).forEach(g=>{
   html+=`<section class="panel group-matches-panel"><div class="group-matches-heading"><div><div class="eyebrow">FAZA GRUPOWA</div><h3>${safe(g.name)}</h3></div><small>${g.matches.length} ${g.matches.length===1?'MECZ':(g.matches.length%10>=2&&g.matches.length%10<=4&&!(g.matches.length%100>=12&&g.matches.length%100<=14)?'MECZE':'MECZÓW')}</small></div><div class="results">`;
   const sortedGroupMatches=g.matches.map((m,index)=>({m,index})).sort((a,b)=>{
    const dateKey=value=>{
     const raw=String(value||'').trim();
     let match=raw.match(/^(\d{4})[-.](\d{1,2})[-.](\d{1,2})$/);
     if(match)return `${match[1]}-${match[2].padStart(2,'0')}-${match[3].padStart(2,'0')}`;
     match=raw.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
     if(match)return `${match[3]}-${match[2].padStart(2,'0')}-${match[1].padStart(2,'0')}`;
     return '';
    };
    const da=dateKey(a.m.date),db=dateKey(b.m.date);
    if(da&&db&&da!==db)return da.localeCompare(db);
    if(da&&!db)return -1;
    if(!da&&db)return 1;
    const ta=String(a.m.time||'').trim(),tb=String(b.m.time||'').trim();
    if(da&&db&&ta&&tb&&ta!==tb)return ta.localeCompare(tb);
    return a.index-b.index;
   }).map(x=>x.m);
   sortedGroupMatches.forEach(m=>{const score=m.played?(m.maps||[]).filter(x=>x&&x.a!==null&&x.b!==null).map(x=>`${x.a}:${x.b}`).join(' / '):'';const matchDate=m.date?safe(m.date+(m.time?' · '+m.time:'')):'Termin do ustalenia';html+=`<div class="result"><div><strong class="result-teams">${teamCell(m.team1Id,m.team1)}<span class="versus">VS</span>${teamCell(m.team2Id,m.team2)}</strong></div><div class="result-scoreblock">${m.played?`<div class="scorebig">${score||'—'}</div>${mapNamesLine(m)}<small class="result-match-date">${matchDate}</small>`:`<div class="scorebig result-scheduled-date">${matchDate}</div>`}</div></div>`;});
   html+='</div></section>';
  });
  html+='</div>';
  const allDone=(state.matches||[]).filter(m=>m.stage==='group'||m.group).length>0&&(state.matches||[]).filter(m=>m.stage==='group'||m.group).every(m=>m.played);
  if(allDone){const qualifiers=groups.flatMap(g=>g.rows.slice(0,2).map((r,i)=>({...r,group:g.name,place:i+1})));html+='<h3 style="margin-top:28px">AWANS DO FAZY PUCHAROWEJ</h3><div class="teamlist">'+qualifiers.map(q=>`<div class="teamcard"><div><small>${safe(q.group)} · ${q.place}. MIEJSCE</small><strong class="result-teams">${teamCell(q.id,q.name)}</strong></div></div>`).join('')+'</div>';}
  root.innerHTML=html;
 }
 Promise.all([
  db.from('tournament_state').select('state').eq('id',1).maybeSingle(),
  // Pobieramy wszystkie drużyny, nie tylko zatwierdzone. Dzięki temu nazwa jest
  // zawsze rozwiązywana z aktualnego rekordu teams po ID.
  db.from('teams').select('id,name,logo_url')
 ]).then(([stateRes,teamsRes])=>{
  if(stateRes.error){root.textContent='Nie udało się pobrać danych turnieju: '+stateRes.error.message;return;}
  if(teamsRes.error){root.textContent='Nie udało się pobrać aktualnych nazw drużyn: '+teamsRes.error.message;return;}
  (teamsRes.data||[]).forEach(t=>{
   const id=String(t.id);
   teamNamesById[id]=String(t.name||'');
   if(t.logo_url){teamLogosById[id]=t.logo_url;teamLogosByName[String(t.name||'').trim().toLocaleLowerCase('pl-PL')]=t.logo_url;}
  });
  render(syncNames(stateRes.data?.state||{}));
 }).catch(e=>{root.textContent='Nie udało się pobrać danych turnieju: '+e.message;});
})();
