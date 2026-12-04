/* Publiczny loader motywu. Domyślny styl pozostaje aktywny, gdy brak ustawienia. */
(async function(){
  try {
    if (!window.supabase || !window.SUPABASE_URL || !window.SUPABASE_PUBLISHABLE_KEY) return;
    const client = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_PUBLISHABLE_KEY, {auth:{persistSession:false,autoRefreshToken:false}});
    const {data,error}=await client.from('site_settings').select('theme').eq('id',1).maybeSingle();
    if(error || !data || !['glass','glass2'].includes(data.theme)) return;
    const link=document.createElement('link'); link.rel='stylesheet';
    link.href='assets/css/'+(data.theme==='glass'?'01_GLASS.css':'02_GLASS2.css')+'?v=1';
    link.dataset.siteTheme=data.theme; document.head.appendChild(link);
  } catch(e) { console.warn('Nie udało się wczytać motywu strony.',e); }
})();
