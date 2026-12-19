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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      analysis_runs: {
        Row: {
          chart_spec_json: Json | null
          conversation_id: string | null
          created_at: string
          dataset_version_id: string | null
          effort: string | null
          est_cost_usd: number | null
          explanation_source: string | null
          grounding_passed: boolean | null
          id: string
          input_tokens: number | null
          llm_ms: number | null
          model: string | null
          output_tokens: number | null
          parameters_json: NonNullable<Json>
          prompt_version: string | null
          result_json: Json | null
          status: string
          tool_ms: number | null
          tool_name: string
          user_id: string
          validation_retries: number
        }
        ComputedFields: never
        Insert: {
          chart_spec_json?: Json | null
          conversation_id?: string | null
          created_at?: string
          dataset_version_id?: string | null
          effort?: string | null
          est_cost_usd?: number | null
          explanation_source?: string | null
          grounding_passed?: boolean | null
          id?: string
          input_tokens?: number | null
          llm_ms?: number | null
          model?: string | null
          output_tokens?: number | null
          parameters_json?: NonNullable<Json>
          prompt_version?: string | null
          result_json?: Json | null
          status: string
          tool_ms?: number | null
          tool_name: string
          user_id: string
          validation_retries?: number
        }
        Update: {
          chart_spec_json?: Json | null
          conversation_id?: string | null
          created_at?: string
          dataset_version_id?: string | null
          effort?: string | null
          est_cost_usd?: number | null
          explanation_source?: string | null
          grounding_passed?: boolean | null
          id?: string
          input_tokens?: number | null
          llm_ms?: number | null
          model?: string | null
          output_tokens?: number | null
          parameters_json?: NonNullable<Json>
          prompt_version?: string | null
          result_json?: Json | null
          status?: string
          tool_ms?: number | null
          tool_name?: string
          user_id?: string
          validation_retries?: number
        }
        Relationships: [
          {
            foreignKeyName: "analysis_runs_conv_user_fk"
            columns: ["conversation_id", "user_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "analysis_runs_dataset_version_id_fkey"
            columns: ["dataset_version_id"]
            isOneToOne: false
            referencedRelation: "dataset_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      answer_feedback: {
        Row: {
          analysis_run_id: string
          comment: string | null
          created_at: string
          id: string
          rating: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          analysis_run_id: string
          comment?: string | null
          created_at?: string
          id?: string
          rating: number
          user_id: string
        }
        Update: {
          analysis_run_id?: string
          comment?: string | null
          created_at?: string
          id?: string
          rating?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "answer_feedback_run_user_fk"
            columns: ["analysis_run_id", "user_id"]
            isOneToOne: true
            referencedRelation: "analysis_runs"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      business_profiles: {
        Row: {
          business_name: string
          business_type: string | null
          country: string | null
          created_at: string
          currency: string
          goals: string | null
          id: string
          industry: string | null
          locale: string
          product_categories: string[]
          region: string | null
          sales_channels: string[]
          timezone: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          business_name: string
          business_type?: string | null
          country?: string | null
          created_at?: string
          currency?: string
          goals?: string | null
          id?: string
          industry?: string | null
          locale?: string
          product_categories?: string[]
          region?: string | null
          sales_channels?: string[]
          timezone?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          business_name?: string
          business_type?: string | null
          country?: string | null
          created_at?: string
          currency?: string
          goals?: string | null
          id?: string
          industry?: string | null
          locale?: string
          product_categories?: string[]
          region?: string | null
          sales_channels?: string[]
          timezone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      conversations: {
        Row: {
          created_at: string
          dataset_id: string
          id: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dataset_id: string
          id?: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          dataset_id?: string
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_dataset_id_fkey"
            columns: ["dataset_id"]
            isOneToOne: false
            referencedRelation: "datasets"
            referencedColumns: ["id"]
          },
        ]
      }
      dataset_columns: {
        Row: {
          column_name: string
          confirmed_role: string | null
          dataset_version_id: string
          derivation_json: Json | null
          description: string | null
          distinct_count: number | null
          id: string
          inferred_type: string
          is_derived: boolean
          null_count: number | null
          position: number
          role_confidence: number | null
          sample_values_json: Json | null
          source_name: string | null
          suggested_role: string | null
          unit: string | null
        }
        ComputedFields: never
        Insert: {
          column_name: string
          confirmed_role?: string | null
          dataset_version_id: string
          derivation_json?: Json | null
          description?: string | null
          distinct_count?: number | null
          id?: string
          inferred_type: string
          is_derived?: boolean
          null_count?: number | null
          position: number
          role_confidence?: number | null
          sample_values_json?: Json | null
          source_name?: string | null
          suggested_role?: string | null
          unit?: string | null
        }
        Update: {
          column_name?: string
          confirmed_role?: string | null
          dataset_version_id?: string
          derivation_json?: Json | null
          description?: string | null
          distinct_count?: number | null
          id?: string
          inferred_type?: string
          is_derived?: boolean
          null_count?: number | null
          position?: number
          role_confidence?: number | null
          sample_values_json?: Json | null
          source_name?: string | null
          suggested_role?: string | null
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "dataset_columns_dataset_version_id_fkey"
            columns: ["dataset_version_id"]
            isOneToOne: false
            referencedRelation: "dataset_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      dataset_versions: {
        Row: {
          column_count: number | null
          created_at: string
          dataset_id: string
          error_message: string | null
          file_size_bytes: number | null
          id: string
          kind: string
          original_path: string | null
          parent_version_id: string | null
          parquet_path: string | null
          prep_steps_json: Json | null
          profile_json: Json | null
          row_count: number | null
          status: string
          version_no: number
        }
        ComputedFields: never
        Insert: {
          column_count?: number | null
          created_at?: string
          dataset_id: string
          error_message?: string | null
          file_size_bytes?: number | null
          id?: string
          kind: string
          original_path?: string | null
          parent_version_id?: string | null
          parquet_path?: string | null
          prep_steps_json?: Json | null
          profile_json?: Json | null
          row_count?: number | null
          status?: string
          version_no: number
        }
        Update: {
          column_count?: number | null
          created_at?: string
          dataset_id?: string
          error_message?: string | null
          file_size_bytes?: number | null
          id?: string
          kind?: string
          original_path?: string | null
          parent_version_id?: string | null
          parquet_path?: string | null
          prep_steps_json?: Json | null
          profile_json?: Json | null
          row_count?: number | null
          status?: string
          version_no?: number
        }
        Relationships: [
          {
            foreignKeyName: "dataset_versions_dataset_id_fkey"
            columns: ["dataset_id"]
            isOneToOne: false
            referencedRelation: "datasets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dataset_versions_parent_fk"
            columns: ["parent_version_id", "dataset_id"]
            isOneToOne: false
            referencedRelation: "dataset_versions"
            referencedColumns: ["id", "dataset_id"]
          },
        ]
      }
      datasets: {
        Row: {
          business_profile_id: string | null
          created_at: string
          current_version_id: string | null
          file_type: string
          id: string
          is_demo: boolean
          name: string
          original_filename: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          business_profile_id?: string | null
          created_at?: string
          current_version_id?: string | null
          file_type: string
          id?: string
          is_demo?: boolean
          name: string
          original_filename: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          business_profile_id?: string | null
          created_at?: string
          current_version_id?: string | null
          file_type?: string
          id?: string
          is_demo?: boolean
          name?: string
          original_filename?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "datasets_bp_user_fk"
            columns: ["business_profile_id", "user_id"]
            isOneToOne: false
            referencedRelation: "business_profiles"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "datasets_current_version_fk"
            columns: ["current_version_id", "id"]
            isOneToOne: false
            referencedRelation: "dataset_versions"
            referencedColumns: ["id", "dataset_id"]
          },
        ]
      }
      messages: {
        Row: {
          analysis_run_id: string | null
          answer_json: Json | null
          client_message_id: string | null
          content: string
          conversation_id: string
          created_at: string
          id: string
          role: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          analysis_run_id?: string | null
          answer_json?: Json | null
          client_message_id?: string | null
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          role: string
          status?: string
          user_id: string
        }
        Update: {
          analysis_run_id?: string | null
          answer_json?: Json | null
          client_message_id?: string | null
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          role?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conv_user_fk"
            columns: ["conversation_id", "user_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "messages_run_user_fk"
            columns: ["analysis_run_id", "user_id"]
            isOneToOne: false
            referencedRelation: "analysis_runs"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      saved_insights: {
        Row: {
          analysis_run_id: string | null
          answer_json: Json | null
          created_at: string
          dataset_id: string | null
          id: string
          note: string | null
          pinned: boolean
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          analysis_run_id?: string | null
          answer_json?: Json | null
          created_at?: string
          dataset_id?: string | null
          id?: string
          note?: string | null
          pinned?: boolean
          title: string
          user_id: string
        }
        Update: {
          analysis_run_id?: string | null
          answer_json?: Json | null
          created_at?: string
          dataset_id?: string | null
          id?: string
          note?: string | null
          pinned?: boolean
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_insights_dataset_id_fkey"
            columns: ["dataset_id"]
            isOneToOne: false
            referencedRelation: "datasets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_insights_run_user_fk"
            columns: ["analysis_run_id", "user_id"]
            isOneToOne: false
            referencedRelation: "analysis_runs"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      usage_counters: {
        Row: {
          questions: number
          uploads: number
          usage_date: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          questions?: number
          uploads?: number
          usage_date: string
          user_id: string
        }
        Update: {
          questions?: number
          uploads?: number
          usage_date?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      is_guest: { Args: Record<PropertyKey, never>; Returns: boolean }
      text_items_ok: {
        Args: { items: string[]; max_len: number }
        Returns: boolean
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
