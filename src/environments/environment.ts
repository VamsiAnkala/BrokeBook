// Supabase URL and anon key are public by design (they ship in the bundle).
// Create a project at supabase.com, then paste them here.
export const environment = {
  supabaseUrl: 'https://kdifpphocnshxktauuju.supabase.co',
  supabaseAnonKey: 'sb_publishable_pik8WQVIN1rjMsMd9dasJg_K4IOvHb3',
};

export const isSupabaseConfigured = !environment.supabaseUrl.includes('YOUR-PROJECT');
