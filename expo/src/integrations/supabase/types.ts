/* eslint-disable */
// AUTO-GENERATED — DO NOT EDIT
// Run migrations to regenerate.
//
// Hand-patched 2026-09-24 to add privacy_mode/blocks/reports/profiles_public
// and the new RPC functions from supabase-migration-3-privacy-and-blocking.sql,
// since no Supabase CLI is configured in this project to regenerate this file
// from the live schema. Regenerate for real (`supabase gen types typescript
// --project-id <ref> > this file`) once that's set up, and this patch can go.
//
// Hand-patched again 2026-09-25 to add pins.is_authenticated/authenticated_by/
// authenticated_at, profiles.authenticated_shags_count, the new
// shag_authentications table, and accept_shag_authentication() from
// supabase-migration-4-authenticated-shags.sql.
//
// Hand-patched again 2026-09-28 to add pins.is_hidden / posts.is_hidden /
// reports.content_type / reports.content_id, and the delete_own_account()
// and report_content() functions from supabase-migration-5-account-deletion.sql
// and supabase-migration-6-content-moderation.sql.
//
// Hand-patched again to add pins.duration from
// supabase-migration-8-pin-duration.sql, and delete_own_pin() from
// supabase-migration-10-delete-own-pin.sql.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      friend_requests: {
        Row: {
          created_at: string | null
          from_profile_image: string | null
          from_user_id: string
          from_username: string
          id: string
          status: string
          timestamp: number
          to_user_id: string
        }
        Insert: {
          created_at?: string | null
          from_profile_image?: string | null
          from_user_id: string
          from_username?: string
          id: string
          status?: string
          timestamp: number
          to_user_id: string
        }
        Update: {
          created_at?: string | null
          from_profile_image?: string | null
          from_user_id?: string
          from_username?: string
          id?: string
          status?: string
          timestamp?: number
          to_user_id?: string
        }
        Relationships: []
      }
      friendships: {
        Row: {
          created_at: string | null
          friend_id: string
          friend_profile_image: string | null
          friend_username: string
          id: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          friend_id: string
          friend_profile_image?: string | null
          friend_username?: string
          id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          friend_id?: string
          friend_profile_image?: string | null
          friend_username?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      group_conversation_participants: {
        Row: {
          conversation_id: string
          joined_at: string
          profile_image: string | null
          user_id: string
          username: string | null
        }
        Insert: {
          conversation_id: string
          joined_at?: string
          profile_image?: string | null
          user_id: string
          username?: string | null
        }
        Update: {
          conversation_id?: string
          joined_at?: string
          profile_image?: string | null
          user_id?: string
          username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "group_conversation_participants_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "group_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      group_conversations: {
        Row: {
          created_at: string
          created_by: string
          id: string
          name: string | null
        }
        Insert: {
          created_at?: string
          created_by: string
          id: string
          name?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          name?: string | null
        }
        Relationships: []
      }
      group_message_reads: {
        Row: {
          conversation_id: string
          last_read_at: number
          user_id: string
        }
        Insert: {
          conversation_id: string
          last_read_at?: number
          user_id: string
        }
        Update: {
          conversation_id?: string
          last_read_at?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_message_reads_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "group_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      group_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          from_user_id: string
          id: string
          timestamp: number
        }
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          from_user_id: string
          id: string
          timestamp: number
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          from_user_id?: string
          id?: string
          timestamp?: number
        }
        Relationships: [
          {
            foreignKeyName: "group_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "group_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          content: string
          created_at: string | null
          from_user_id: string
          id: string
          read: boolean
          timestamp: number
          to_user_id: string
        }
        Insert: {
          content?: string
          created_at?: string | null
          from_user_id: string
          id: string
          read?: boolean
          timestamp: number
          to_user_id: string
        }
        Update: {
          content?: string
          created_at?: string | null
          from_user_id?: string
          id?: string
          read?: boolean
          timestamp?: number
          to_user_id?: string
        }
        Relationships: []
      }
      pins: {
        Row: {
          created_at: string | null
          description: string
          id: string
          image: string | null
          is_single_player: boolean
          latitude: number
          location_name: string
          longitude: number
          position: string
          duration: string | null
          rating: number
          timestamp: number
          user_id: string
          is_authenticated: boolean
          authenticated_by: string | null
          authenticated_at: string | null
          is_hidden: boolean
        }
        Insert: {
          created_at?: string | null
          description?: string
          id: string
          image?: string | null
          is_single_player?: boolean
          latitude: number
          location_name?: string
          longitude: number
          position?: string
          duration?: string | null
          rating?: number
          timestamp: number
          user_id: string
          is_authenticated?: boolean
          authenticated_by?: string | null
          authenticated_at?: string | null
          is_hidden?: boolean
        }
        Update: {
          created_at?: string | null
          description?: string
          id?: string
          image?: string | null
          is_single_player?: boolean
          latitude?: number
          location_name?: string
          longitude?: number
          position?: string
          duration?: string | null
          rating?: number
          timestamp?: number
          user_id?: string
          is_authenticated?: boolean
          authenticated_by?: string | null
          authenticated_at?: string | null
          is_hidden?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "pins_authenticated_by_fkey"
            columns: ["authenticated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      shag_authentications: {
        Row: {
          id: string
          pin_id: string
          from_user_id: string
          to_user_id: string
          status: string
          timestamp: number
        }
        Insert: {
          id: string
          pin_id: string
          from_user_id: string
          to_user_id: string
          status?: string
          timestamp: number
        }
        Update: {
          id?: string
          pin_id?: string
          from_user_id?: string
          to_user_id?: string
          status?: string
          timestamp?: number
        }
        Relationships: [
          {
            foreignKeyName: "shag_authentications_pin_id_fkey"
            columns: ["pin_id"]
            isOneToOne: false
            referencedRelation: "pins"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shag_authentications_from_user_id_fkey"
            columns: ["from_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shag_authentications_to_user_id_fkey"
            columns: ["to_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          comments: Json
          content: string
          created_at: string | null
          id: string
          image: string | null
          liked_by: string[]
          likes: number
          profile_image: string | null
          timestamp: number
          user_id: string
          username: string
          is_hidden: boolean
          pin_id: string | null
          kind: string
          meta: Json | null
        }
        Insert: {
          comments?: Json
          content?: string
          created_at?: string | null
          id: string
          image?: string | null
          liked_by?: string[]
          likes?: number
          profile_image?: string | null
          timestamp: number
          user_id: string
          username?: string
          is_hidden?: boolean
          pin_id?: string | null
          kind?: string
          meta?: Json | null
        }
        Update: {
          comments?: Json
          content?: string
          created_at?: string | null
          id?: string
          image?: string | null
          liked_by?: string[]
          likes?: number
          profile_image?: string | null
          timestamp?: number
          user_id?: string
          username?: string
          is_hidden?: boolean
          pin_id?: string | null
          kind?: string
          meta?: Json | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          bio: string
          created_at: string | null
          email: string
          id: string
          is_private: boolean
          privacy_mode: string
          profile_image: string | null
          shags_count: number
          single_player_count: number
          authenticated_shags_count: number
          star_ratings: Json
          updated_at: string | null
          username: string
          relationship_status: string | null
          is_sample: boolean
        }
        Insert: {
          bio?: string
          created_at?: string | null
          email?: string
          id: string
          is_private?: boolean
          privacy_mode?: string
          profile_image?: string | null
          shags_count?: number
          single_player_count?: number
          authenticated_shags_count?: number
          star_ratings?: Json
          updated_at?: string | null
          username?: string
          relationship_status?: string | null
          is_sample?: boolean
        }
        Update: {
          bio?: string
          created_at?: string | null
          email?: string
          id?: string
          is_private?: boolean
          privacy_mode?: string
          profile_image?: string | null
          shags_count?: number
          single_player_count?: number
          authenticated_shags_count?: number
          star_ratings?: Json
          updated_at?: string | null
          username?: string
          relationship_status?: string | null
          is_sample?: boolean
        }
        Relationships: []
      }
      post_reactions: {
        Row: {
          post_id: string
          user_id: string
          emoji: string
          created_at: string
        }
        Insert: {
          post_id: string
          user_id: string
          emoji: string
          created_at?: string
        }
        Update: {
          post_id?: string
          user_id?: string
          emoji?: string
          created_at?: string
        }
        Relationships: []
      }
      partner_invites: {
        Row: {
          code: string
          from_user_id: string
          pin_id: string | null
          created_at: string
          expires_at: string
          accepted_by: string | null
          accepted_at: string | null
        }
        Insert: {
          code?: string
          from_user_id: string
          pin_id?: string | null
          created_at?: string
          expires_at?: string
          accepted_by?: string | null
          accepted_at?: string | null
        }
        Update: {
          code?: string
          from_user_id?: string
          pin_id?: string | null
          created_at?: string
          expires_at?: string
          accepted_by?: string | null
          accepted_at?: string | null
        }
        Relationships: []
      }
      profile_details: {
        Row: {
          user_id: string
          birth_date: string
          country: string
          gender: string | null
          relationship_status: string | null
          show_relationship_status: boolean
          updated_at: string
        }
        Insert: {
          user_id: string
          birth_date: string
          country: string
          gender?: string | null
          relationship_status?: string | null
          show_relationship_status?: boolean
          updated_at?: string
        }
        Update: {
          user_id?: string
          birth_date?: string
          country?: string
          gender?: string | null
          relationship_status?: string | null
          show_relationship_status?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
          id: string
        }
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
          id: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
          id?: string
        }
        Relationships: []
      }
      reports: {
        Row: {
          created_at: string
          details: string
          id: string
          reason: string
          reported_id: string
          reporter_id: string
          status: string
          content_type: string | null
          content_id: string | null
        }
        Insert: {
          created_at?: string
          details?: string
          id: string
          reason: string
          reported_id: string
          reporter_id: string
          status?: string
          content_type?: string | null
          content_id?: string | null
        }
        Update: {
          created_at?: string
          details?: string
          id?: string
          reason?: string
          reported_id?: string
          reporter_id?: string
          status?: string
          content_type?: string | null
          content_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      profiles_public: {
        Row: {
          id: string
          username: string
          profile_image: string | null
          bio: string
          privacy_mode: string
          relationship_status: string | null
          is_sample: boolean
        }
        Relationships: []
      }
    }
    Functions: {
      accept_friend_request: {
        Args: { p_request_id: string }
        Returns: undefined
      }
      accept_partner_invite: {
        Args: { p_code: string }
        Returns: Json
      }
      get_leaderboard: {
        Args: { p_board: string; p_period: string; p_scope: string }
        Returns: {
          id: string
          username: string
          profile_image: string | null
          value: number
          rank: number | null
          previous_rank: number | null
          is_me: boolean
        }[]
      }
      add_post_comment: {
        Args: { p_comment: Json; p_post_id: string }
        Returns: undefined
      }
      is_conversation_participant: {
        Args: { p_conversation_id: string }
        Returns: boolean
      }
      remove_friendship: {
        Args: { p_other_user_id: string }
        Returns: undefined
      }
      toggle_post_like: { Args: { p_post_id: string }; Returns: undefined }
      block_user: { Args: { p_user_id: string }; Returns: undefined }
      unblock_user: { Args: { p_user_id: string }; Returns: undefined }
      report_user: {
        Args: { p_user_id: string; p_reason: string; p_details?: string }
        Returns: undefined
      }
      get_blocked_users: {
        Args: Record<PropertyKey, never>
        Returns: { id: string; username: string; profile_image: string | null }[]
      }
      get_global_rankings: {
        Args: { p_single_player?: boolean; p_limit?: number }
        Returns: { id: string; username: string; profile_image: string | null; count: number }[]
      }
      get_friends_rankings: {
        Args: { p_single_player?: boolean }
        Returns: { id: string; username: string; profile_image: string | null; count: number }[]
      }
      accept_shag_authentication: {
        Args: { p_request_id: string }
        Returns: undefined
      }
      delete_own_account: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      delete_own_pin: {
        Args: { p_pin_id: string }
        Returns: undefined
      }
      report_content: {
        Args: { p_content_type: string; p_content_id: string; p_reason: string; p_details?: string }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
