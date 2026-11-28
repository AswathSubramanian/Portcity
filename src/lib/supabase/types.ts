/** Hand-written database types for the tables in supabase/migrations. */
import type { CityConfig } from '@/engine/types';

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: { id: string; display_name: string; handle: string | null; created_at: string };
        Insert: never;
        Update: { display_name?: string; handle?: string | null };
        Relationships: [];
      };
      cities: {
        Row: {
          id: string; owner_id: string; slug: string; status: 'draft' | 'published'; theme: string;
          config: CityConfig; published_config: CityConfig | null; published_at: string | null; updated_at: string;
        };
        Insert: { owner_id: string; config: CityConfig; theme?: string };
        Update: { config?: CityConfig; theme?: string };
        Relationships: [];
      };
      resume_imports: {
        Row: { id: number; user_id: string; created_at: string };
        Insert: { user_id: string };
        Update: never;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      publish_city: { Args: Record<string, never>; Returns: string };
      unpublish_city: { Args: Record<string, never>; Returns: undefined };
      get_published_city: { Args: { p_handle: string }; Returns: CityConfig | null };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
