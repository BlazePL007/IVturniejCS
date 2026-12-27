/* Oficjalne wyniki końcowe — publikowane po zamknięciu fazy pucharowej. */
(()=>{
 const root=document.getElementById('finalTournamentResults');
 const db=window.supabase?.createClient(window.SUPABASE_URL,window.SUPABASE_PUBLISHABLE_KEY);
 if(!root||!db)return;
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const totals=(state,key)=>{
  const sums={};
  const entries=[...(Array.isArray(state[key])?state[key]:[])];
  [...(state.matches||[]),...(state.playoffs||[])].forEach(match=>entries.push(...(Array.isArray(match[key])?match[key]:[])));
  entries.forEach(entry=>{const player=String(entry?.player||'').trim();if(!player)return;const id=player.toLocaleLowerCase('pl-PL');if(!sums[id])sums[id]={player,count:0};sums[id].count+=Number(entry.count)||0;});
  return Object.values(sums).sort((a,b)=>b.count-a.count||a.player.localeCompare(b.player,'pl'));
 };
 const rankRows=(rows,valueLabel)=>rows.length?`<ol class="final-ranking-list">${rows.map((row,index)=>`<li><span class="final-rank-number">${index+1}.</span><strong>${esc(row.player)}</strong><span class="final-ranking-value">${row.count} ${valueLabel}</span></li>`).join('')}</ol>`:'<p class="note">Klasyfikacja nie została jeszcze uzupełniona.</p>';
 const teamLogo=team=>team?.logo_url?`<img class="final-team-logo" src="${esc(team.logo_url)}" alt="" loading="lazy" onerror="this.style.display='none'">`:'';
 db.from('tournament_state').select('state').eq('id',1).maybeSingle().then(async({data,error})=>{
  if(error)throw error;
  const state=data?.state||{};
  if(state.playoffsClosed!==true){root.innerHTML='<section class="panel"><div class="eyebrow">WYNIKI NIEOPUBLIKOWANE</div><h2>TURNIEJ TRWA</h2><p class="note">Wyniki końcowe pojawią się tutaj po zamknięciu fazy pucharowej przez administratora.</p></section>';return;}
  const {data:teamsData,error:teamsError}=await db.from('teams').select('id,name,logo_url').eq('status','approved');
  if(teamsError)throw teamsError;
  const teams=new Map((teamsData||[]).map(team=>[String(team.id),team]));
  const topFour=(Array.isArray(state.finalStandings)?state.finalStandings:[])
   .filter(row=>Number(row.place)>=1&&Number(row.place)<=4)
   .sort((a,b)=>Number(a.place)-Number(b.place));
  const manualRows=Array.isArray(state.manualFinalStandings)?state.manualFinalStandings:[];
  const total=Math.max(4,Number(state.teamCount)||16);
  const manualComplete=state.manualFinalStandingsPublished===true&&manualRows.length===total-4&&manualRows.every((row,index)=>Number(row.place)===index+5&&row.teamId!=null);
  const standings=manualComplete?[...topFour,...manualRows].sort((a,b)=>Number(a.place)-Number(b.place)):topFour;
  const mvp=totals(state,'mvpEntries');
  const audience=totals(state,'audienceEntries');
  const maps=(Array.isArray(state.mapStats)?state.mapStats:[]).slice().sort((a,b)=>(Number(b.count)||0)-(Number(a.count)||0)||String(a.name||'').localeCompare(String(b.name||''),'pl'));
  let html='';
  html+=`<section class="panel final-results-section"><div class="eyebrow">KLASYFIKACJA DRUŻYN</div><h2>KOŃCOWE MIEJSCA</h2>`;
  html+=topFour.length?`<ol class="final-team-ranking">${standings.map(row=>{const team=teams.get(String(row.teamId));const name=team?.name||row.name||'Nieznana drużyna';return `<li class="final-team-row"><span class="final-rank-number">${Number(row.place)}.</span>${teamLogo(team)}<strong>${esc(name)}</strong>${Number(row.place)===1?'<span class="champion-tag">MISTRZ</span>':''}</li>`;}).join('')}</ol>${manualComplete?'':'<p class="note final-pending-manual-standings">Miejsca 5–'+total+' będą dostępne po wpisaniu i opublikowaniu klasyfikacji przez organizatora.</p>'}`:'<p class="note">Brak zapisanej klasyfikacji końcowej.</p>';
  html+='</section>';
  html+=`<section class="panel final-results-section"><div class="eyebrow">WYRÓŻNIENIE INDYWIDUALNE</div><h2>KLASYFIKACJA MVP</h2>${rankRows(mvp,'MVP')}</section>`;
  html+=`<section class="panel final-results-section"><div class="eyebrow">GŁOSOWANIE WIDZÓW</div><h2>NAGRODA PUBLICZNOŚCI</h2>${rankRows(audience,'pkt.')}</section>`;
  html+=`<section class="panel final-results-section"><div class="eyebrow">MAPY TURNIEJU</div><h2>LICZBA ROZEGRANYCH MAP</h2>`;
  html+=maps.length?`<div class="final-map-ranking">${maps.map((map,index)=>`<div class="final-map-row"><span class="final-rank-number">${index+1}.</span>${map.image?`<img src="${esc(map.image)}" alt="${esc(map.name||'Mapa')}" loading="lazy">`:'<div class="map-placeholder">CS2</div>'}<strong>${esc(map.name||'Nieznana mapa')}</strong><span class="final-ranking-value">${Number(map.count)||0} razy</span></div>`).join('')}</div>`:'<p class="note">Brak danych o rozegranych mapach.</p>';
  html+='</section>';
  root.innerHTML=html;
 }).catch(error=>{root.innerHTML=`<section class="panel"><p class="note">Nie udało się pobrać wyników końcowych: ${esc(error.message||error)}</p></section>`;});
})();