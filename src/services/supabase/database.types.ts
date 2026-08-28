// Supabase-generated-compatible shape synchronized with the repository
// migrations. Regenerate from the live public schema after every deployed
// change with the command documented in supabase/README.md.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          display_name: string | null;
          avatar_url: string | null;
          home_city: string | null;
          onboarding_complete: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name?: string | null;
          avatar_url?: string | null;
          home_city?: string | null;
          onboarding_complete?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string | null;
          avatar_url?: string | null;
          home_city?: string | null;
          onboarding_complete?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_preferences: {
        Row: {
          user_id: string;
          interests: string[];
          dietary_preferences: string[];
          default_budget: string | null;
          default_distance_km: number | null;
          default_social_context: string | null;
          default_spontaneity_mode: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          interests?: string[];
          dietary_preferences?: string[];
          default_budget?: string | null;
          default_distance_km?: number | null;
          default_social_context?: string | null;
          default_spontaneity_mode?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          interests?: string[];
          dietary_preferences?: string[];
          default_budget?: string | null;
          default_distance_km?: number | null;
          default_social_context?: string | null;
          default_spontaneity_mode?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      recommendation_sessions: {
        Row: {
          id: string;
          user_id: string;
          latitude: number | null;
          longitude: number | null;
          mood: string | null;
          social_context: string | null;
          budget: string | null;
          available_minutes: number | null;
          radius_km: number | null;
          search_latitude: number | null;
          search_longitude: number | null;
          search_location_label: string | null;
          search_timezone: string | null;
          requested_datetime: string | null;
          spontaneity_mode: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          latitude?: number | null;
          longitude?: number | null;
          mood?: string | null;
          social_context?: string | null;
          budget?: string | null;
          available_minutes?: number | null;
          radius_km?: number | null;
          search_latitude?: number | null;
          search_longitude?: number | null;
          search_location_label?: string | null;
          search_timezone?: string | null;
          requested_datetime?: string | null;
          spontaneity_mode?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          latitude?: number | null;
          longitude?: number | null;
          mood?: string | null;
          social_context?: string | null;
          budget?: string | null;
          available_minutes?: number | null;
          radius_km?: number | null;
          search_latitude?: number | null;
          search_longitude?: number | null;
          search_location_label?: string | null;
          search_timezone?: string | null;
          requested_datetime?: string | null;
          spontaneity_mode?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      recommendations: {
        Row: {
          id: string;
          session_id: string | null;
          user_id: string;
          external_place_id: string | null;
          source: string | null;
          candidate_kind: string;
          source_url: string | null;
          source_name: string | null;
          source_type: string | null;
          event_starts_at: string | null;
          event_ends_at: string | null;
          place_name: string;
          category: string | null;
          latitude: number | null;
          longitude: number | null;
          estimated_distance_km: number | null;
          estimated_duration_minutes: number | null;
          price_level: number | null;
          score: number | null;
          recommendation_reason: string | null;
          rank_position: number | null;
          accepted: boolean;
          rejected: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          session_id?: string | null;
          user_id: string;
          external_place_id?: string | null;
          source?: string | null;
          candidate_kind?: string;
          source_url?: string | null;
          source_name?: string | null;
          source_type?: string | null;
          event_starts_at?: string | null;
          event_ends_at?: string | null;
          place_name: string;
          category?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          estimated_distance_km?: number | null;
          estimated_duration_minutes?: number | null;
          price_level?: number | null;
          score?: number | null;
          recommendation_reason?: string | null;
          rank_position?: number | null;
          accepted?: boolean;
          rejected?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          session_id?: string | null;
          user_id?: string;
          external_place_id?: string | null;
          source?: string | null;
          candidate_kind?: string;
          source_url?: string | null;
          source_name?: string | null;
          source_type?: string | null;
          event_starts_at?: string | null;
          event_ends_at?: string | null;
          place_name?: string;
          category?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          estimated_distance_km?: number | null;
          estimated_duration_minutes?: number | null;
          price_level?: number | null;
          score?: number | null;
          recommendation_reason?: string | null;
          rank_position?: number | null;
          accepted?: boolean;
          rejected?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'recommendations_session_id_fkey';
            columns: ['session_id'];
            isOneToOne: false;
            referencedRelation: 'recommendation_sessions';
            referencedColumns: ['id'];
          },
        ];
      };
      recommendation_feedback: {
        Row: {
          id: string;
          recommendation_id: string;
          user_id: string;
          positive: boolean;
          reason: string | null;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          recommendation_id: string;
          user_id: string;
          positive: boolean;
          reason?: string | null;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          recommendation_id?: string;
          user_id?: string;
          positive?: boolean;
          reason?: string | null;
          notes?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'recommendation_feedback_recommendation_id_fkey';
            columns: ['recommendation_id'];
            isOneToOne: false;
            referencedRelation: 'recommendations';
            referencedColumns: ['id'];
          },
        ];
      };
      recommendation_reports: {
        Row: {
          id: string;
          user_id: string;
          recommendation_id: string | null;
          provider: string;
          provider_id: string;
          candidate_kind: 'PLACE' | 'EVENT' | 'ACTIVITY';
          reason: 'CLOSED_OR_GONE' | 'EVENT_CANCELLED_OR_OVER' | 'INCORRECT_INFORMATION' |
            'WRONG_LOCATION' | 'UNSAFE' | 'INAPPROPRIATE' | 'DUPLICATE_OR_WRONG_RESULT' | 'OTHER';
          notes: string | null;
          status: 'SUBMITTED' | 'REVIEWED' | 'DISMISSED';
          created_at: string;
          reviewed_at: string | null;
        };
        Insert: {
          id?: string;
          user_id?: string;
          recommendation_id: string;
          provider?: string;
          provider_id?: string;
          candidate_kind?: 'PLACE' | 'EVENT' | 'ACTIVITY';
          reason: 'CLOSED_OR_GONE' | 'EVENT_CANCELLED_OR_OVER' | 'INCORRECT_INFORMATION' |
            'WRONG_LOCATION' | 'UNSAFE' | 'INAPPROPRIATE' | 'DUPLICATE_OR_WRONG_RESULT' | 'OTHER';
          notes?: string | null;
          status?: 'SUBMITTED' | 'REVIEWED' | 'DISMISSED';
          created_at?: string;
          reviewed_at?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          recommendation_id?: string | null;
          provider?: string;
          provider_id?: string;
          candidate_kind?: 'PLACE' | 'EVENT' | 'ACTIVITY';
          reason?: 'CLOSED_OR_GONE' | 'EVENT_CANCELLED_OR_OVER' | 'INCORRECT_INFORMATION' |
            'WRONG_LOCATION' | 'UNSAFE' | 'INAPPROPRIATE' | 'DUPLICATE_OR_WRONG_RESULT' | 'OTHER';
          notes?: string | null;
          status?: 'SUBMITTED' | 'REVIEWED' | 'DISMISSED';
          created_at?: string;
          reviewed_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'recommendation_reports_recommendation_id_fkey';
            columns: ['recommendation_id'];
            isOneToOne: false;
            referencedRelation: 'recommendations';
            referencedColumns: ['id'];
          },
        ];
      };
      candidate_suppressions: {
        Row: {
          id: string;
          user_id: string | null;
          provider: string;
          provider_id: string;
          status: 'REVIEW_REQUIRED' | 'SUPPRESSED';
          reason: 'USER_BLOCK' | 'SAFETY_REVIEW' | 'LEGAL_REVIEW' |
            'USER_REPORT_THRESHOLD' | 'MODERATION_POLICY' | 'PROVIDER_SUPPRESSION';
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          provider: string;
          provider_id: string;
          status: 'REVIEW_REQUIRED' | 'SUPPRESSED';
          reason: 'USER_BLOCK' | 'SAFETY_REVIEW' | 'LEGAL_REVIEW' |
            'USER_REPORT_THRESHOLD' | 'MODERATION_POLICY' | 'PROVIDER_SUPPRESSION';
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string | null;
          provider?: string;
          provider_id?: string;
          status?: 'REVIEW_REQUIRED' | 'SUPPRESSED';
          reason?: 'USER_BLOCK' | 'SAFETY_REVIEW' | 'LEGAL_REVIEW' |
            'USER_REPORT_THRESHOLD' | 'MODERATION_POLICY' | 'PROVIDER_SUPPRESSION';
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      planned_experiences: {
        Row: {
          id: string; user_id: string; recommendation_id: string | null; external_place_id: string;
          provider: string; place_name: string; description: string | null; source_url: string | null; source_name: string | null; source_type: string | null;
          candidate_kind: 'PLACE' | 'EVENT' | 'ACTIVITY'; ends_at: string | null; time_zone: string | null;
          address: string | null; latitude: number | null; longitude: number | null; category: string | null;
          planned_for: string; status: 'planned' | 'completed' | 'cancelled'; calendar_event_id: string | null;
          notification_id: string | null; reminder_offset_minutes: number | null; estimated_duration_minutes: number | null;
          created_at: string; updated_at: string;
        };
        Insert: {
          id?: string; user_id: string; recommendation_id?: string | null; external_place_id: string;
          provider: string; place_name: string; description?: string | null; source_url?: string | null; source_name?: string | null; source_type?: string | null;
          candidate_kind?: 'PLACE' | 'EVENT' | 'ACTIVITY'; ends_at?: string | null; time_zone?: string | null;
          address?: string | null; latitude?: number | null; longitude?: number | null; category?: string | null;
          planned_for: string; status?: 'planned' | 'completed' | 'cancelled'; calendar_event_id?: string | null;
          notification_id?: string | null; reminder_offset_minutes?: number | null; estimated_duration_minutes?: number | null;
          created_at?: string; updated_at?: string;
        };
        Update: {
          id?: string; user_id?: string; recommendation_id?: string | null; external_place_id?: string;
          provider?: string; place_name?: string; description?: string | null; source_url?: string | null; source_name?: string | null; source_type?: string | null;
          candidate_kind?: 'PLACE' | 'EVENT' | 'ACTIVITY'; ends_at?: string | null; time_zone?: string | null;
          address?: string | null; latitude?: number | null; longitude?: number | null; category?: string | null;
          planned_for?: string; status?: 'planned' | 'completed' | 'cancelled'; calendar_event_id?: string | null;
          notification_id?: string | null; reminder_offset_minutes?: number | null; estimated_duration_minutes?: number | null;
          created_at?: string; updated_at?: string;
        };
        Relationships: [
          { foreignKeyName: 'planned_experiences_recommendation_id_fkey'; columns: ['recommendation_id']; isOneToOne: false; referencedRelation: 'recommendations'; referencedColumns: ['id'] },
        ];
      };
      favourites: {
        Row: {
          id: string;
          user_id: string;
          external_place_id: string;
          place_name: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          external_place_id: string;
          place_name: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          external_place_id?: string;
          place_name?: string;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

type DefaultSchema = Database[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof Database },
  TableName extends DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
    ? keyof (Database[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        Database[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
  ? (Database[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      Database[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer Row;
    }
    ? Row
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer Row;
      }
      ? Row
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema['Tables']
    | { schema: keyof Database },
  TableName extends DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
    ? keyof Database[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
  ? Database[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer Insert;
    }
    ? Insert
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends { Insert: infer Insert }
      ? Insert
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema['Tables']
    | { schema: keyof Database },
  TableName extends DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
    ? keyof Database[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
  ? Database[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer Update;
    }
    ? Update
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends { Update: infer Update }
      ? Update
      : never
    : never;
