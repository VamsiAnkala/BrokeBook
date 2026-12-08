import { Injectable } from '@angular/core';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { environment, isSupabaseConfigured } from '../../../environments/environment';

/** The single Supabase client. Auth and data must share it so requests carry the user's session. */
@Injectable({ providedIn: 'root' })
export class SupabaseService {
  readonly client: SupabaseClient | null = isSupabaseConfigured
    ? createClient(environment.supabaseUrl, environment.supabaseAnonKey)
    : null;
}
