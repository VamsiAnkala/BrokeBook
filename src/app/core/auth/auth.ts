import { Injectable, computed, inject, signal } from '@angular/core';
import { Session } from '@supabase/supabase-js';
import { SupabaseService } from './supabase.service';

/** Session state. Without Supabase keys (demo mode) there is nothing to log in to, so everything is "authenticated". */
@Injectable({ providedIn: 'root' })
export class Auth {
  private readonly client = inject(SupabaseService).client;

  readonly session = signal<Session | null>(null);
  readonly authenticated = computed(() => !this.client || this.session() !== null);
  readonly email = computed(() => this.session()?.user.email ?? null);
  readonly requiresLogin = !!this.client;

  private readonly ready: Promise<void>;

  constructor() {
    if (!this.client) {
      this.ready = Promise.resolve();
      return;
    }
    const client = this.client;
    // Only set a signal in this callback; calling supabase from inside it can deadlock the auth lock.
    client.auth.onAuthStateChange((_event, session) => this.session.set(session));
    this.ready = client.auth.getSession().then(({ data }) => this.session.set(data.session));
  }

  whenReady(): Promise<void> {
    return this.ready;
  }

  /** Returns an error message, or null on success. */
  async signIn(email: string, password: string): Promise<string | null> {
    if (!this.client) return null;
    const { error } = await this.client.auth.signInWithPassword({ email: email.trim(), password });
    if (!error) return null;
    return /invalid login/i.test(error.message) ? 'Wrong email or password.' : error.message;
  }

  async signOut(): Promise<void> {
    await this.client?.auth.signOut();
  }
}
