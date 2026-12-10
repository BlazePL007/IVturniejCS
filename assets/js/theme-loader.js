/* Wspólny loader motywu dla publicznej drabinki i prywatnego podglądu admina.
   Odczytuje ten sam rekord site_settings, który zapisuje panel administratora. */
(function () {
  const VERSION = '20261210-4';
  const allowed = new Set(['default', 'glass', 'glass2']);

  window.__siteSupabaseClient = window.__siteSupabaseClient || (
    window.supabase && window.SUPABASE_URL && window.SUPABASE_PUBLISHABLE_KEY
      ? window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_PUBLISHABLE_KEY, {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
            storage: window.localStorage
          }
        })
      : null
  );

  const applyTheme = async () => {
    const db = window.__siteSupabaseClient;
    if (!db) throw new Error('Brak konfiguracji klienta Supabase.');

    const { data, error } = await db
      .from('site_settings')
      .select('theme')
      .eq('id', 1)
      .maybeSingle();
    if (error) throw error;

    const theme = allowed.has(data?.theme) ? data.theme : 'default';
    document.documentElement.dataset.siteTheme = theme;
    document.body?.setAttribute('data-site-theme', theme);

    document.querySelectorAll('link[data-site-theme-link]').forEach(link => link.remove());
    if (theme === 'default') return theme;

    const href = new URL(`assets/css/${theme === 'glass' ? 'GLASS.css' : 'GLASS2.css'}?v=${VERSION}`, document.baseURI).href;
    await new Promise((resolve, reject) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.dataset.siteThemeLink = theme;
      link.onload = () => resolve();
      link.onerror = () => reject(new Error(`Nie udało się załadować motywu ${theme}.`));
      document.head.appendChild(link);
    });
    return theme;
  };

  window.__siteThemeReady = applyTheme().catch(error => {
    document.documentElement.dataset.siteThemeError = '1';
    console.error('[theme-loader] Nie udało się pobrać lub zastosować motywu z site_settings:', error);
    return 'default';
  });
})();
