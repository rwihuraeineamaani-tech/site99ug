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
      access_change_history: {
        Row: {
          actor_id: string | null
          after_roles: Database["public"]["Enums"]["app_role"][]
          before_roles: Database["public"]["Enums"]["app_role"][]
          created_at: string
          id: string
          reason: string
          target_user_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          after_roles?: Database["public"]["Enums"]["app_role"][]
          before_roles?: Database["public"]["Enums"]["app_role"][]
          created_at?: string
          id?: string
          reason: string
          target_user_id: string
        }
        Update: {
          actor_id?: string | null
          after_roles?: Database["public"]["Enums"]["app_role"][]
          before_roles?: Database["public"]["Enums"]["app_role"][]
          created_at?: string
          id?: string
          reason?: string
          target_user_id?: string
        }
        Relationships: []
      }
      access_requests: {
        Row: {
          brand: string
          brief: string
          created_at: string
          email: string
          id: string
          name: string
          territory: string
        }
        ComputedFields: never
        Insert: {
          brand: string
          brief: string
          created_at?: string
          email: string
          id?: string
          name: string
          territory: string
        }
        Update: {
          brand?: string
          brief?: string
          created_at?: string
          email?: string
          id?: string
          name?: string
          territory?: string
        }
        Relationships: []
      }
      account_metrics: {
        Row: {
          account_id: string
          created_at: string
          filled_at: string
          filled_by: string | null
          followers: number | null
          id: string
          impressions: number | null
          link_clicks: number | null
          posts: number | null
          profile_visits: number | null
          reach: number | null
          updated_at: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          created_at?: string
          filled_at?: string
          filled_by?: string | null
          followers?: number | null
          id?: string
          impressions?: number | null
          link_clicks?: number | null
          posts?: number | null
          profile_visits?: number | null
          reach?: number | null
          updated_at?: string
          week_start: string
        }
        Update: {
          account_id?: string
          created_at?: string
          filled_at?: string
          filled_by?: string | null
          followers?: number | null
          id?: string
          impressions?: number | null
          link_clicks?: number | null
          posts?: number | null
          profile_visits?: number | null
          reach?: number | null
          updated_at?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_metrics_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "client_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_log: {
        Row: {
          action: string
          actor_id: string
          actor_kind: string
          area: string
          created_at: string
          detail: NonNullable<Json>
          entity_id: string | null
          entity_type: string | null
          id: string
          path: string | null
          summary: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string
          actor_kind?: string
          area?: string
          created_at?: string
          detail?: NonNullable<Json>
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          path?: string | null
          summary?: string | null
        }
        Update: {
          action?: string
          actor_id?: string
          actor_kind?: string
          area?: string
          created_at?: string
          detail?: NonNullable<Json>
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          path?: string | null
          summary?: string | null
        }
        Relationships: []
      }
      ai_leads: {
        Row: {
          company: string | null
          created_at: string
          email: string
          id: string
          message: string | null
          name: string
        }
        ComputedFields: never
        Insert: {
          company?: string | null
          created_at?: string
          email: string
          id?: string
          message?: string | null
          name: string
        }
        Update: {
          company?: string | null
          created_at?: string
          email?: string
          id?: string
          message?: string | null
          name?: string
        }
        Relationships: []
      }
      announcements: {
        Row: {
          body: string | null
          created_at: string
          created_by: string | null
          id: string
          published: boolean
          published_at: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          published?: boolean
          published_at?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          body?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          published?: boolean
          published_at?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      approval_audit: {
        Row: {
          actor_id: string | null
          created_at: string
          detail: NonNullable<Json>
          event_type: string
          id: string
          instance_id: string | null
          summary: string
          workflow_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          event_type: string
          id?: string
          instance_id?: string | null
          summary: string
          workflow_id?: string | null
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          event_type?: string
          id?: string
          instance_id?: string | null
          summary?: string
          workflow_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "approval_audit_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "approval_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_audit_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "approval_workflows"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_decisions: {
        Row: {
          actor_id: string
          created_at: string
          decision: string
          evidence_url: string | null
          id: string
          instance_id: string
          note: string | null
          task_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string
          created_at?: string
          decision: string
          evidence_url?: string | null
          id?: string
          instance_id: string
          note?: string | null
          task_id: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          decision?: string
          evidence_url?: string | null
          id?: string
          instance_id?: string
          note?: string | null
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "approval_decisions_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "approval_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_decisions_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "approval_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_delegations: {
        Row: {
          active: boolean
          created_at: string
          created_by: string
          delegate_id: string
          delegator_id: string
          department: string | null
          ends_at: string
          id: string
          reason: string | null
          starts_at: string
          updated_at: string
          workflow_id: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string
          delegate_id: string
          delegator_id: string
          department?: string | null
          ends_at: string
          id?: string
          reason?: string | null
          starts_at: string
          updated_at?: string
          workflow_id?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string
          delegate_id?: string
          delegator_id?: string
          department?: string | null
          ends_at?: string
          id?: string
          reason?: string | null
          starts_at?: string
          updated_at?: string
          workflow_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "approval_delegations_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "approval_workflows"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_instances: {
        Row: {
          amount: number | null
          completed_at: string | null
          context: NonNullable<Json>
          created_at: string
          current_node_ids: string[]
          detail: string | null
          entity_id: string
          entity_type: string
          id: string
          requester_id: string
          status: string
          title: string
          updated_at: string
          workflow_id: string
          workflow_version_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          completed_at?: string | null
          context?: NonNullable<Json>
          created_at?: string
          current_node_ids?: string[]
          detail?: string | null
          entity_id: string
          entity_type: string
          id?: string
          requester_id?: string
          status?: string
          title: string
          updated_at?: string
          workflow_id: string
          workflow_version_id: string
        }
        Update: {
          amount?: number | null
          completed_at?: string | null
          context?: NonNullable<Json>
          created_at?: string
          current_node_ids?: string[]
          detail?: string | null
          entity_id?: string
          entity_type?: string
          id?: string
          requester_id?: string
          status?: string
          title?: string
          updated_at?: string
          workflow_id?: string
          workflow_version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "approval_instances_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "approval_workflows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_instances_workflow_version_id_fkey"
            columns: ["workflow_version_id"]
            isOneToOne: false
            referencedRelation: "approval_workflow_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_tasks: {
        Row: {
          acted_at: string | null
          acted_by: string | null
          assigned_role: Database["public"]["Enums"]["app_role"] | null
          assigned_user_id: string | null
          created_at: string
          due_at: string | null
          exclude_requester: boolean
          id: string
          instance_id: string
          node_id: string
          node_label: string
          reminder_at: string | null
          require_distinct_actor: boolean
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          acted_at?: string | null
          acted_by?: string | null
          assigned_role?: Database["public"]["Enums"]["app_role"] | null
          assigned_user_id?: string | null
          created_at?: string
          due_at?: string | null
          exclude_requester?: boolean
          id?: string
          instance_id: string
          node_id: string
          node_label: string
          reminder_at?: string | null
          require_distinct_actor?: boolean
          status?: string
          updated_at?: string
        }
        Update: {
          acted_at?: string | null
          acted_by?: string | null
          assigned_role?: Database["public"]["Enums"]["app_role"] | null
          assigned_user_id?: string | null
          created_at?: string
          due_at?: string | null
          exclude_requester?: boolean
          id?: string
          instance_id?: string
          node_id?: string
          node_label?: string
          reminder_at?: string | null
          require_distinct_actor?: boolean
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "approval_tasks_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "approval_instances"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_workflow_versions: {
        Row: {
          created_at: string
          created_by: string
          edges: NonNullable<Json>
          id: string
          nodes: NonNullable<Json>
          notes: string | null
          published_at: string | null
          published_by: string | null
          state: string
          updated_at: string
          validation: NonNullable<Json>
          version: number
          workflow_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          edges?: NonNullable<Json>
          id?: string
          nodes?: NonNullable<Json>
          notes?: string | null
          published_at?: string | null
          published_by?: string | null
          state?: string
          updated_at?: string
          validation?: NonNullable<Json>
          version: number
          workflow_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          edges?: NonNullable<Json>
          id?: string
          nodes?: NonNullable<Json>
          notes?: string | null
          published_at?: string | null
          published_by?: string | null
          state?: string
          updated_at?: string
          validation?: NonNullable<Json>
          version?: number
          workflow_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "approval_workflow_versions_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "approval_workflows"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_workflows: {
        Row: {
          active: boolean
          created_at: string
          created_by: string
          current_version_id: string | null
          department: string
          description: string | null
          entity_type: string
          id: string
          name: string
          updated_at: string
          workflow_key: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string
          current_version_id?: string | null
          department: string
          description?: string | null
          entity_type: string
          id?: string
          name: string
          updated_at?: string
          workflow_key: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string
          current_version_id?: string | null
          department?: string
          description?: string | null
          entity_type?: string
          id?: string
          name?: string
          updated_at?: string
          workflow_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "approval_workflows_current_version_fk"
            columns: ["current_version_id"]
            isOneToOne: false
            referencedRelation: "approval_workflow_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_records: {
        Row: {
          clock_in_at: string | null
          clock_out_at: string | null
          created_at: string
          day: string
          excuse_reason: string | null
          excused_by: string | null
          id: string
          lat: number | null
          late_minutes: number
          lng: number | null
          note: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          clock_in_at?: string | null
          clock_out_at?: string | null
          created_at?: string
          day: string
          excuse_reason?: string | null
          excused_by?: string | null
          id?: string
          lat?: number | null
          late_minutes?: number
          lng?: number | null
          note?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          clock_in_at?: string | null
          clock_out_at?: string | null
          created_at?: string
          day?: string
          excuse_reason?: string | null
          excused_by?: string | null
          id?: string
          lat?: number | null
          late_minutes?: number
          lng?: number | null
          note?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      attendance_settings: {
        Row: {
          cutoff_time: string
          enabled: boolean
          enforce_cutoff: boolean
          exempt_user_ids: string[]
          geo_lat: number | null
          geo_lng: number | null
          geo_radius_m: number
          geofence_enabled: boolean
          grace_min: number
          id: number
          require_clockout: boolean
          updated_at: string
          updated_by: string | null
          work_days: number[]
        }
        ComputedFields: never
        Insert: {
          cutoff_time?: string
          enabled?: boolean
          enforce_cutoff?: boolean
          exempt_user_ids?: string[]
          geo_lat?: number | null
          geo_lng?: number | null
          geo_radius_m?: number
          geofence_enabled?: boolean
          grace_min?: number
          id?: number
          require_clockout?: boolean
          updated_at?: string
          updated_by?: string | null
          work_days?: number[]
        }
        Update: {
          cutoff_time?: string
          enabled?: boolean
          enforce_cutoff?: boolean
          exempt_user_ids?: string[]
          geo_lat?: number | null
          geo_lng?: number | null
          geo_radius_m?: number
          geofence_enabled?: boolean
          grace_min?: number
          id?: number
          require_clockout?: boolean
          updated_at?: string
          updated_by?: string | null
          work_days?: number[]
        }
        Relationships: []
      }
      availability_blocks: {
        Row: {
          all_day: boolean
          byweekday: number[]
          created_at: string
          created_by: string | null
          end_date: string | null
          end_time: string | null
          freq: string
          id: string
          interval_n: number
          note: string | null
          occurrences: number | null
          owner_kind: string
          owner_user_id: string | null
          resident_id: string | null
          start_date: string
          start_time: string | null
          strictness: string
          title: string
          until: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          all_day?: boolean
          byweekday?: number[]
          created_at?: string
          created_by?: string | null
          end_date?: string | null
          end_time?: string | null
          freq?: string
          id?: string
          interval_n?: number
          note?: string | null
          occurrences?: number | null
          owner_kind?: string
          owner_user_id?: string | null
          resident_id?: string | null
          start_date: string
          start_time?: string | null
          strictness?: string
          title: string
          until?: string | null
          updated_at?: string
        }
        Update: {
          all_day?: boolean
          byweekday?: number[]
          created_at?: string
          created_by?: string | null
          end_date?: string | null
          end_time?: string | null
          freq?: string
          id?: string
          interval_n?: number
          note?: string | null
          occurrences?: number | null
          owner_kind?: string
          owner_user_id?: string | null
          resident_id?: string | null
          start_date?: string
          start_time?: string | null
          strictness?: string
          title?: string
          until?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "availability_blocks_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
        ]
      }
      brand_assets: {
        Row: {
          created_at: string
          created_by: string | null
          file_path: string
          id: string
          label: string
          resident_id: string
          sort: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          file_path: string
          id?: string
          label?: string
          resident_id: string
          sort?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          file_path?: string
          id?: string
          label?: string
          resident_id?: string
          sort?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "brand_assets_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
        ]
      }
      brand_guidelines: {
        Row: {
          colours: NonNullable<Json>
          created_at: string
          created_by: string | null
          donts: string | null
          dos: string | null
          id: string
          notes: string | null
          pdf_path: string | null
          primary_font: string | null
          primary_font_use: string | null
          resident_id: string
          secondary_font: string | null
          secondary_font_use: string | null
          tone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          colours?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          donts?: string | null
          dos?: string | null
          id?: string
          notes?: string | null
          pdf_path?: string | null
          primary_font?: string | null
          primary_font_use?: string | null
          resident_id: string
          secondary_font?: string | null
          secondary_font_use?: string | null
          tone?: string | null
          updated_at?: string
        }
        Update: {
          colours?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          donts?: string | null
          dos?: string | null
          id?: string
          notes?: string | null
          pdf_path?: string | null
          primary_font?: string | null
          primary_font_use?: string | null
          resident_id?: string
          secondary_font?: string | null
          secondary_font_use?: string | null
          tone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "brand_guidelines_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: true
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
        ]
      }
      briefs: {
        Row: {
          body: string | null
          content_id: string | null
          created_at: string
          created_by: string | null
          file_url: string | null
          id: string
          resident_id: string
          shoot_day_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          content_id?: string | null
          created_at?: string
          created_by?: string | null
          file_url?: string | null
          id?: string
          resident_id: string
          shoot_day_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          body?: string | null
          content_id?: string | null
          created_at?: string
          created_by?: string | null
          file_url?: string | null
          id?: string
          resident_id?: string
          shoot_day_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "briefs_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "briefs_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "briefs_shoot_day_id_fkey"
            columns: ["shoot_day_id"]
            isOneToOne: false
            referencedRelation: "shoot_days"
            referencedColumns: ["id"]
          },
        ]
      }
      budgets: {
        Row: {
          cap_ugx: number
          category: string
          created_at: string
          created_by: string | null
          id: string
          month: string
          notes: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cap_ugx: number
          category: string
          created_at?: string
          created_by?: string | null
          id?: string
          month: string
          notes?: string | null
          updated_at?: string
        }
        Update: {
          cap_ugx?: number
          category?: string
          created_at?: string
          created_by?: string | null
          id?: string
          month?: string
          notes?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      calendar_busy_slots: {
        Row: {
          all_day: boolean
          byweekday: number[]
          calendar_item_id: string
          created_at: string
          end_date: string
          end_time: string | null
          freq: string
          interval_n: number
          occurrences: number | null
          owner_user_id: string
          start_date: string
          start_time: string | null
          strictness: string
          until: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          all_day: boolean
          byweekday?: number[]
          calendar_item_id: string
          created_at?: string
          end_date: string
          end_time?: string | null
          freq: string
          interval_n: number
          occurrences?: number | null
          owner_user_id: string
          start_date: string
          start_time?: string | null
          strictness: string
          until?: string | null
          updated_at?: string
        }
        Update: {
          all_day?: boolean
          byweekday?: number[]
          calendar_item_id?: string
          created_at?: string
          end_date?: string
          end_time?: string | null
          freq?: string
          interval_n?: number
          occurrences?: number | null
          owner_user_id?: string
          start_date?: string
          start_time?: string | null
          strictness?: string
          until?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_busy_slots_calendar_item_id_fkey"
            columns: ["calendar_item_id"]
            isOneToOne: true
            referencedRelation: "calendar_items"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_items: {
        Row: {
          all_day: boolean
          byweekday: number[]
          created_at: string
          end_date: string
          end_time: string | null
          freq: string
          id: string
          interval_n: number
          location: string | null
          note: string | null
          occurrences: number | null
          owner_user_id: string
          reminder_at: string | null
          reminder_dismissed_at: string | null
          reminder_minutes: number | null
          start_date: string
          start_time: string | null
          strictness: string
          timezone: string
          title: string
          until: string | null
          updated_at: string
          visibility: string
          work_id: string | null
          work_kind: string | null
          work_label: string | null
          work_path: string | null
        }
        ComputedFields: never
        Insert: {
          all_day?: boolean
          byweekday?: number[]
          created_at?: string
          end_date: string
          end_time?: string | null
          freq?: string
          id?: string
          interval_n?: number
          location?: string | null
          note?: string | null
          occurrences?: number | null
          owner_user_id?: string
          reminder_at?: string | null
          reminder_dismissed_at?: string | null
          reminder_minutes?: number | null
          start_date: string
          start_time?: string | null
          strictness?: string
          timezone?: string
          title: string
          until?: string | null
          updated_at?: string
          visibility?: string
          work_id?: string | null
          work_kind?: string | null
          work_label?: string | null
          work_path?: string | null
        }
        Update: {
          all_day?: boolean
          byweekday?: number[]
          created_at?: string
          end_date?: string
          end_time?: string | null
          freq?: string
          id?: string
          interval_n?: number
          location?: string | null
          note?: string | null
          occurrences?: number | null
          owner_user_id?: string
          reminder_at?: string | null
          reminder_dismissed_at?: string | null
          reminder_minutes?: number | null
          start_date?: string
          start_time?: string | null
          strictness?: string
          timezone?: string
          title?: string
          until?: string | null
          updated_at?: string
          visibility?: string
          work_id?: string | null
          work_kind?: string | null
          work_label?: string | null
          work_path?: string | null
        }
        Relationships: []
      }
      calendar_reminder_reads: {
        Row: {
          calendar_item_id: string
          dismissed_at: string
          occurrence_date: string
          owner_user_id: string
        }
        ComputedFields: never
        Insert: {
          calendar_item_id: string
          dismissed_at?: string
          occurrence_date: string
          owner_user_id?: string
        }
        Update: {
          calendar_item_id?: string
          dismissed_at?: string
          occurrence_date?: string
          owner_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_reminder_reads_calendar_item_id_fkey"
            columns: ["calendar_item_id"]
            isOneToOne: false
            referencedRelation: "calendar_items"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_forecasts: {
        Row: {
          campaign_id: string | null
          created_at: string
          created_by: string | null
          id: string
          inputs: NonNullable<Json>
          name: string
          outputs: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          campaign_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          inputs?: NonNullable<Json>
          name: string
          outputs?: NonNullable<Json>
        }
        Update: {
          campaign_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          inputs?: NonNullable<Json>
          name?: string
          outputs?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "campaign_forecasts_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_results: {
        Row: {
          campaign_id: string
          clicks: number
          conversions: number
          created_at: string
          created_by: string | null
          engagements: number
          id: string
          impressions: number
          platform: string | null
          reach: number
          recorded_on: string
          revenue_ugx: number
          talent_id: string | null
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          clicks?: number
          conversions?: number
          created_at?: string
          created_by?: string | null
          engagements?: number
          id?: string
          impressions?: number
          platform?: string | null
          reach?: number
          recorded_on?: string
          revenue_ugx?: number
          talent_id?: string | null
        }
        Update: {
          campaign_id?: string
          clicks?: number
          conversions?: number
          created_at?: string
          created_by?: string | null
          engagements?: number
          id?: string
          impressions?: number
          platform?: string | null
          reach?: number
          recorded_on?: string
          revenue_ugx?: number
          talent_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "campaign_results_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_results_talent_id_fkey"
            columns: ["talent_id"]
            isOneToOne: false
            referencedRelation: "talent"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_talent: {
        Row: {
          campaign_id: string
          created_at: string
          fee_ugx: number
          id: string
          posts: number
          talent_id: string
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          created_at?: string
          fee_ugx?: number
          id?: string
          posts?: number
          talent_id: string
        }
        Update: {
          campaign_id?: string
          created_at?: string
          fee_ugx?: number
          id?: string
          posts?: number
          talent_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_talent_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_talent_talent_id_fkey"
            columns: ["talent_id"]
            isOneToOne: false
            referencedRelation: "talent"
            referencedColumns: ["id"]
          },
        ]
      }
      campaigns: {
        Row: {
          budget_ugx: number
          created_at: string
          created_by: string | null
          ends_on: string | null
          id: string
          name: string
          notes: string | null
          objective: string | null
          platforms: string[]
          resident_id: string | null
          starts_on: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          budget_ugx?: number
          created_at?: string
          created_by?: string | null
          ends_on?: string | null
          id?: string
          name: string
          notes?: string | null
          objective?: string | null
          platforms?: string[]
          resident_id?: string | null
          starts_on?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          budget_ugx?: number
          created_at?: string
          created_by?: string | null
          ends_on?: string | null
          id?: string
          name?: string
          notes?: string | null
          objective?: string | null
          platforms?: string[]
          resident_id?: string | null
          starts_on?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaigns_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
        ]
      }
      cash_requests: {
        Row: {
          amount_ugx: number
          attachment_path: string | null
          category: string
          created_at: string
          decline_reason: string | null
          declined_by: string | null
          founder_approved_at: string | null
          founder_approved_by: string | null
          id: string
          md_approved_at: string | null
          md_approved_by: string | null
          needed_on: string | null
          purpose: string
          requester: string
          resident_id: string | null
          shoot_day_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_ugx: number
          attachment_path?: string | null
          category?: string
          created_at?: string
          decline_reason?: string | null
          declined_by?: string | null
          founder_approved_at?: string | null
          founder_approved_by?: string | null
          id?: string
          md_approved_at?: string | null
          md_approved_by?: string | null
          needed_on?: string | null
          purpose: string
          requester?: string
          resident_id?: string | null
          shoot_day_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount_ugx?: number
          attachment_path?: string | null
          category?: string
          created_at?: string
          decline_reason?: string | null
          declined_by?: string | null
          founder_approved_at?: string | null
          founder_approved_by?: string | null
          id?: string
          md_approved_at?: string | null
          md_approved_by?: string | null
          needed_on?: string | null
          purpose?: string
          requester?: string
          resident_id?: string | null
          shoot_day_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cash_requests_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cash_requests_shoot_day_id_fkey"
            columns: ["shoot_day_id"]
            isOneToOne: false
            referencedRelation: "shoot_days"
            referencedColumns: ["id"]
          },
        ]
      }
      cashbook_deleted: {
        Row: {
          batch: string
          deleted_at: string
          deleted_by: string | null
          id: string
          line: NonNullable<Json>
          reason: string
          spend_ids: string[]
        }
        ComputedFields: never
        Insert: {
          batch: string
          deleted_at?: string
          deleted_by?: string | null
          id: string
          line: NonNullable<Json>
          reason: string
          spend_ids?: string[]
        }
        Update: {
          batch?: string
          deleted_at?: string
          deleted_by?: string | null
          id?: string
          line?: NonNullable<Json>
          reason?: string
          spend_ids?: string[]
        }
        Relationships: []
      }
      cashbook_entries: {
        Row: {
          amount_ugx: number
          attachment_path: string | null
          category: string
          charge_for_id: string | null
          charge_ugx: number
          counterparty_kind: string
          counterparty_name: string
          created_at: string
          created_by: string | null
          direction: string
          doc_number: string | null
          entry_date: string
          event_id: string | null
          id: string
          invoice_id: string | null
          note: string | null
          project_id: string | null
          reconciled_at: string | null
          reconciled_by: string | null
          reference: string | null
          resident_contract_id: string | null
          resident_id: string | null
          reverses_id: string | null
          tid: string | null
          transaction_id: string | null
          transfer_group_id: string | null
          updated_at: string
          wallet_id: string
        }
        ComputedFields: never
        Insert: {
          amount_ugx: number
          attachment_path?: string | null
          category?: string
          charge_for_id?: string | null
          charge_ugx?: number
          counterparty_kind?: string
          counterparty_name?: string
          created_at?: string
          created_by?: string | null
          direction: string
          doc_number?: string | null
          entry_date?: string
          event_id?: string | null
          id?: string
          invoice_id?: string | null
          note?: string | null
          project_id?: string | null
          reconciled_at?: string | null
          reconciled_by?: string | null
          reference?: string | null
          resident_contract_id?: string | null
          resident_id?: string | null
          reverses_id?: string | null
          tid?: string | null
          transaction_id?: string | null
          transfer_group_id?: string | null
          updated_at?: string
          wallet_id: string
        }
        Update: {
          amount_ugx?: number
          attachment_path?: string | null
          category?: string
          charge_for_id?: string | null
          charge_ugx?: number
          counterparty_kind?: string
          counterparty_name?: string
          created_at?: string
          created_by?: string | null
          direction?: string
          doc_number?: string | null
          entry_date?: string
          event_id?: string | null
          id?: string
          invoice_id?: string | null
          note?: string | null
          project_id?: string | null
          reconciled_at?: string | null
          reconciled_by?: string | null
          reference?: string | null
          resident_contract_id?: string | null
          resident_id?: string | null
          reverses_id?: string | null
          tid?: string | null
          transaction_id?: string | null
          transfer_group_id?: string | null
          updated_at?: string
          wallet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cashbook_entries_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cashbook_entries_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cashbook_entries_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cashbook_entries_resident_contract_id_fkey"
            columns: ["resident_contract_id"]
            isOneToOne: false
            referencedRelation: "resident_contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cashbook_entries_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cashbook_entries_reverses_id_fkey"
            columns: ["reverses_id"]
            isOneToOne: false
            referencedRelation: "cashbook_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cashbook_entries_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cashbook_entries_wallet_id_fkey"
            columns: ["wallet_id"]
            isOneToOne: false
            referencedRelation: "wallets"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          body: string
          created_at: string
          edited_at: string | null
          files: Json | null
          id: string
          sender_id: string
          thread_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          edited_at?: string | null
          files?: Json | null
          id?: string
          sender_id: string
          thread_id: string
        }
        Update: {
          body?: string
          created_at?: string
          edited_at?: string | null
          files?: Json | null
          id?: string
          sender_id?: string
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "chat_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_participants: {
        Row: {
          id: string
          joined_at: string
          last_read_at: string
          thread_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          joined_at?: string
          last_read_at?: string
          thread_id: string
          user_id: string
        }
        Update: {
          id?: string
          joined_at?: string
          last_read_at?: string
          thread_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_participants_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "chat_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_threads: {
        Row: {
          created_at: string
          created_by: string
          direct_key: string
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          direct_key: string
          id?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          direct_key?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      client_accounts: {
        Row: {
          active: boolean
          created_at: string
          handle: string
          id: string
          platform: string
          resident_id: string
          sort: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          handle?: string
          id?: string
          platform: string
          resident_id: string
          sort?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          handle?: string
          id?: string
          platform?: string
          resident_id?: string
          sort?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_accounts_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
        ]
      }
      client_assignments: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          kind: string
          resident_id: string
          share_amount_ugx: number | null
          share_percent: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          resident_id: string
          share_amount_ugx?: number | null
          share_percent?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          resident_id?: string
          share_amount_ugx?: number | null
          share_percent?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_assignments_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
        ]
      }
      client_feedback: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          kind: string
          note: string | null
          rating: number
          resident_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          note?: string | null
          rating?: number
          resident_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          note?: string | null
          rating?: number
          resident_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_feedback_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
        ]
      }
      client_files: {
        Row: {
          category: string
          created_at: string
          file_path: string
          id: string
          label: string
          mime_type: string | null
          resident_id: string
          size_bytes: number | null
          uploaded_by: string
          uploaded_by_client: boolean
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          file_path: string
          id?: string
          label: string
          mime_type?: string | null
          resident_id: string
          size_bytes?: number | null
          uploaded_by?: string
          uploaded_by_client?: boolean
        }
        Update: {
          category?: string
          created_at?: string
          file_path?: string
          id?: string
          label?: string
          mime_type?: string | null
          resident_id?: string
          size_bytes?: number | null
          uploaded_by?: string
          uploaded_by_client?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "client_files_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
        ]
      }
      client_followups: {
        Row: {
          assigned_to: string | null
          created_at: string
          created_by: string | null
          done_at: string | null
          due_date: string | null
          id: string
          resident_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          created_at?: string
          created_by?: string | null
          done_at?: string | null
          due_date?: string | null
          id?: string
          resident_id: string
          title: string
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          created_by?: string | null
          done_at?: string | null
          due_date?: string | null
          id?: string
          resident_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_followups_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
        ]
      }
      client_funds: {
        Row: {
          added_by: string | null
          amount_ugx: number
          attachment_path: string | null
          created_at: string
          direction: string
          id: string
          method: string | null
          note: string | null
          received_on: string
          reference: string | null
          resident_id: string
          shoot_day_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          added_by?: string | null
          amount_ugx: number
          attachment_path?: string | null
          created_at?: string
          direction?: string
          id?: string
          method?: string | null
          note?: string | null
          received_on?: string
          reference?: string | null
          resident_id: string
          shoot_day_id?: string | null
          updated_at?: string
        }
        Update: {
          added_by?: string | null
          amount_ugx?: number
          attachment_path?: string | null
          created_at?: string
          direction?: string
          id?: string
          method?: string | null
          note?: string | null
          received_on?: string
          reference?: string | null
          resident_id?: string
          shoot_day_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_funds_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_funds_shoot_day_id_fkey"
            columns: ["shoot_day_id"]
            isOneToOne: false
            referencedRelation: "shoot_days"
            referencedColumns: ["id"]
          },
        ]
      }
      client_goals: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string | null
          due_on: string | null
          id: string
          metric: string
          notes: string | null
          owner_user_id: string | null
          resident_id: string
          review_note: string | null
          review_state: string
          sort: number
          start_value: number | null
          status: string
          submitted_at: string | null
          submitted_by: string | null
          target_value: number | null
          title: string
          unit: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          due_on?: string | null
          id?: string
          metric?: string
          notes?: string | null
          owner_user_id?: string | null
          resident_id: string
          review_note?: string | null
          review_state?: string
          sort?: number
          start_value?: number | null
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          target_value?: number | null
          title: string
          unit?: string | null
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          due_on?: string | null
          id?: string
          metric?: string
          notes?: string | null
          owner_user_id?: string | null
          resident_id?: string
          review_note?: string | null
          review_state?: string
          sort?: number
          start_value?: number | null
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          target_value?: number | null
          title?: string
          unit?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_goals_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
        ]
      }
      client_interactions: {
        Row: {
          created_at: string
          created_by: string | null
          happened_at: string
          id: string
          kind: string
          resident_id: string
          summary: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          happened_at?: string
          id?: string
          kind?: string
          resident_id: string
          summary: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          happened_at?: string
          id?: string
          kind?: string
          resident_id?: string
          summary?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_interactions_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
        ]
      }
      client_plans: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string | null
          id: string
          owner_user_id: string | null
          resident_id: string
          review_note: string | null
          review_state: string
          submitted_at: string | null
          submitted_by: string | null
          summary: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          owner_user_id?: string | null
          resident_id: string
          review_note?: string | null
          review_state?: string
          submitted_at?: string | null
          submitted_by?: string | null
          summary?: string | null
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          owner_user_id?: string | null
          resident_id?: string
          review_note?: string | null
          review_state?: string
          submitted_at?: string | null
          submitted_by?: string | null
          summary?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_plans_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: true
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
        ]
      }
      client_reports: {
        Row: {
          created_at: string
          created_by: string | null
          file_name: string | null
          file_path: string | null
          id: string
          month: string
          published: boolean
          published_at: string | null
          resident_id: string
          summary: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          file_name?: string | null
          file_path?: string | null
          id?: string
          month: string
          published?: boolean
          published_at?: string | null
          resident_id: string
          summary?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          file_name?: string | null
          file_path?: string | null
          id?: string
          month?: string
          published?: boolean
          published_at?: string | null
          resident_id?: string
          summary?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_reports_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
        ]
      }
      client_targets: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string | null
          id: string
          metric: string
          month: string
          notes: string | null
          resident_id: string | null
          review_note: string | null
          review_state: string
          submitted_at: string | null
          submitted_by: string | null
          target_value: number
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          metric: string
          month: string
          notes?: string | null
          resident_id?: string | null
          review_note?: string | null
          review_state?: string
          submitted_at?: string | null
          submitted_by?: string | null
          target_value: number
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          metric?: string
          month?: string
          notes?: string | null
          resident_id?: string | null
          review_note?: string | null
          review_state?: string
          submitted_at?: string | null
          submitted_by?: string | null
          target_value?: number
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_targets_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_reads: {
        Row: {
          entity_id: string
          entity_kind: string
          id: string
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          entity_id: string
          entity_kind: string
          id?: string
          read_at?: string
          user_id: string
        }
        Update: {
          entity_id?: string
          entity_kind?: string
          id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: []
      }
      compliance_items: {
        Row: {
          authority: string | null
          created_at: string
          created_by: string | null
          id: string
          name: string
          notes: string | null
          owner_user_id: string | null
          reference_no: string | null
          renews_on: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          authority?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          notes?: string | null
          owner_user_id?: string | null
          reference_no?: string | null
          renews_on?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          authority?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          notes?: string | null
          owner_user_id?: string | null
          reference_no?: string | null
          renews_on?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      content_crew: {
        Row: {
          content_id: string
          created_at: string
          due_at: string | null
          id: string
          note: string | null
          role: string
          sort: number
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          content_id: string
          created_at?: string
          due_at?: string | null
          id?: string
          note?: string | null
          role: string
          sort?: number
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          content_id?: string
          created_at?: string
          due_at?: string | null
          id?: string
          note?: string | null
          role?: string
          sort?: number
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "content_crew_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
        ]
      }
      content_items: {
        Row: {
          added_by: string | null
          added_on: string
          approved_at: string | null
          approved_by: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          cancelled_reason: string | null
          caption_edited_by_client_at: string | null
          caption_suggestions: string | null
          client_caption: string | null
          client_idea_month: string | null
          client_review_note: string | null
          client_review_state: string
          client_reviewed_at: string | null
          collab_handle: string | null
          collab_status: string
          collab_url: string | null
          content_type: string
          created_at: string
          created_by: string | null
          crew_notes: string | null
          declined_note: string | null
          edit_file_url: string | null
          edit_remarks: string | null
          editor: string | null
          editor_done_at: string | null
          founder_approved_at: string | null
          id: string
          lead: string | null
          link: string | null
          metrics: NonNullable<Json>
          metrics_due_at: string | null
          metrics_filled_at: string | null
          notes: string | null
          planned_at: string | null
          platforms: string[]
          post_reminder_sent_at: string | null
          post_window_end: string | null
          post_window_start: string | null
          posted_at: string | null
          posted_from: string | null
          posted_links: string[]
          posted_slots: NonNullable<Json>
          posted_to: string | null
          project_id: string | null
          ref_no: number
          resident_id: string | null
          scheduled_post_at: string | null
          sent_direct: boolean
          shoot_at: string | null
          shooter: string | null
          sort: number
          source: string
          spontaneous: boolean
          stage: string
          tags: NonNullable<Json>
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          added_by?: string | null
          added_on?: string
          approved_at?: string | null
          approved_by?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          cancelled_reason?: string | null
          caption_edited_by_client_at?: string | null
          caption_suggestions?: string | null
          client_caption?: string | null
          client_idea_month?: string | null
          client_review_note?: string | null
          client_review_state?: string
          client_reviewed_at?: string | null
          collab_handle?: string | null
          collab_status?: string
          collab_url?: string | null
          content_type?: string
          created_at?: string
          created_by?: string | null
          crew_notes?: string | null
          declined_note?: string | null
          edit_file_url?: string | null
          edit_remarks?: string | null
          editor?: string | null
          editor_done_at?: string | null
          founder_approved_at?: string | null
          id?: string
          lead?: string | null
          link?: string | null
          metrics?: NonNullable<Json>
          metrics_due_at?: string | null
          metrics_filled_at?: string | null
          notes?: string | null
          planned_at?: string | null
          platforms?: string[]
          post_reminder_sent_at?: string | null
          post_window_end?: string | null
          post_window_start?: string | null
          posted_at?: string | null
          posted_from?: string | null
          posted_links?: string[]
          posted_slots?: NonNullable<Json>
          posted_to?: string | null
          project_id?: string | null
          ref_no?: number
          resident_id?: string | null
          scheduled_post_at?: string | null
          sent_direct?: boolean
          shoot_at?: string | null
          shooter?: string | null
          sort?: number
          source?: string
          spontaneous?: boolean
          stage?: string
          tags?: NonNullable<Json>
          title: string
          updated_at?: string
        }
        Update: {
          added_by?: string | null
          added_on?: string
          approved_at?: string | null
          approved_by?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          cancelled_reason?: string | null
          caption_edited_by_client_at?: string | null
          caption_suggestions?: string | null
          client_caption?: string | null
          client_idea_month?: string | null
          client_review_note?: string | null
          client_review_state?: string
          client_reviewed_at?: string | null
          collab_handle?: string | null
          collab_status?: string
          collab_url?: string | null
          content_type?: string
          created_at?: string
          created_by?: string | null
          crew_notes?: string | null
          declined_note?: string | null
          edit_file_url?: string | null
          edit_remarks?: string | null
          editor?: string | null
          editor_done_at?: string | null
          founder_approved_at?: string | null
          id?: string
          lead?: string | null
          link?: string | null
          metrics?: NonNullable<Json>
          metrics_due_at?: string | null
          metrics_filled_at?: string | null
          notes?: string | null
          planned_at?: string | null
          platforms?: string[]
          post_reminder_sent_at?: string | null
          post_window_end?: string | null
          post_window_start?: string | null
          posted_at?: string | null
          posted_from?: string | null
          posted_links?: string[]
          posted_slots?: NonNullable<Json>
          posted_to?: string | null
          project_id?: string | null
          ref_no?: number
          resident_id?: string | null
          scheduled_post_at?: string | null
          sent_direct?: boolean
          shoot_at?: string | null
          shooter?: string | null
          sort?: number
          source?: string
          spontaneous?: boolean
          stage?: string
          tags?: NonNullable<Json>
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_items_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_items_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
        ]
      }
      content_video_comments: {
        Row: {
          at_seconds: number
          author_id: string
          body: string
          created_at: string
          done_at: string | null
          done_by: string | null
          from_client: boolean
          id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          at_seconds?: number
          author_id?: string
          body: string
          created_at?: string
          done_at?: string | null
          done_by?: string | null
          from_client?: boolean
          id?: string
          video_id: string
        }
        Update: {
          at_seconds?: number
          author_id?: string
          body?: string
          created_at?: string
          done_at?: string | null
          done_by?: string | null
          from_client?: boolean
          id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_video_comments_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "content_videos"
            referencedColumns: ["id"]
          },
        ]
      }
      content_videos: {
        Row: {
          content_item_id: string
          created_at: string
          deleted_at: string | null
          file_name: string
          id: string
          pages: string[] | null
          path: string
          replaced_at: string | null
          size_bytes: number
          uploaded_by: string
          version: number
        }
        ComputedFields: never
        Insert: {
          content_item_id: string
          created_at?: string
          deleted_at?: string | null
          file_name: string
          id?: string
          pages?: string[] | null
          path: string
          replaced_at?: string | null
          size_bytes: number
          uploaded_by?: string
          version?: number
        }
        Update: {
          content_item_id?: string
          created_at?: string
          deleted_at?: string | null
          file_name?: string
          id?: string
          pages?: string[] | null
          path?: string
          replaced_at?: string | null
          size_bytes?: number
          uploaded_by?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "content_videos_content_item_id_fkey"
            columns: ["content_item_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_lifecycle_settings: {
        Row: {
          enforce_client_status: boolean
          id: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          enforce_client_status?: boolean
          id?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          enforce_client_status?: boolean
          id?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      contracts: {
        Row: {
          contract_type: string
          created_at: string
          created_by: string | null
          ends_on: string | null
          file_path: string | null
          id: string
          notes: string | null
          owner_user_id: string | null
          party_kind: string
          party_name: string
          resident_id: string | null
          starts_on: string | null
          status: string
          title: string
          updated_at: string
          value_ugx: number | null
        }
        ComputedFields: never
        Insert: {
          contract_type?: string
          created_at?: string
          created_by?: string | null
          ends_on?: string | null
          file_path?: string | null
          id?: string
          notes?: string | null
          owner_user_id?: string | null
          party_kind?: string
          party_name: string
          resident_id?: string | null
          starts_on?: string | null
          status?: string
          title: string
          updated_at?: string
          value_ugx?: number | null
        }
        Update: {
          contract_type?: string
          created_at?: string
          created_by?: string | null
          ends_on?: string | null
          file_path?: string | null
          id?: string
          notes?: string | null
          owner_user_id?: string | null
          party_kind?: string
          party_name?: string
          resident_id?: string | null
          starts_on?: string | null
          status?: string
          title?: string
          updated_at?: string
          value_ugx?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "contracts_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
        ]
      }
      dashboard_layouts: {
        Row: {
          created_at: string
          id: string
          panels: NonNullable<Json>
          role: Database["public"]["Enums"]["app_role"] | null
          scope: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          panels?: NonNullable<Json>
          role?: Database["public"]["Enums"]["app_role"] | null
          scope: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          panels?: NonNullable<Json>
          role?: Database["public"]["Enums"]["app_role"] | null
          scope?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      document_profile: {
        Row: {
          address: string | null
          bank_account_name: string | null
          bank_account_number: string | null
          bank_branch: string | null
          bank_name: string | null
          bank_swift: string | null
          books_start_date: string | null
          company_name: string
          default_vat_rate: number
          email: string | null
          finance_contact_email: string | null
          finance_contact_name: string | null
          finance_contact_phone: string | null
          financial_year_start: string | null
          id: number
          invoice_due_days: number
          invoice_terms: string | null
          momo_code: string | null
          momo_name: string | null
          momo_network: string | null
          nssf_number: string | null
          phone: string | null
          receipt_note: string | null
          reg_number: string | null
          signatory_name: string | null
          signatory_title: string | null
          tin: string | null
          updated_at: string
          updated_by: string | null
          vat_registered: boolean
          website: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          bank_account_name?: string | null
          bank_account_number?: string | null
          bank_branch?: string | null
          bank_name?: string | null
          bank_swift?: string | null
          books_start_date?: string | null
          company_name?: string
          default_vat_rate?: number
          email?: string | null
          finance_contact_email?: string | null
          finance_contact_name?: string | null
          finance_contact_phone?: string | null
          financial_year_start?: string | null
          id?: number
          invoice_due_days?: number
          invoice_terms?: string | null
          momo_code?: string | null
          momo_name?: string | null
          momo_network?: string | null
          nssf_number?: string | null
          phone?: string | null
          receipt_note?: string | null
          reg_number?: string | null
          signatory_name?: string | null
          signatory_title?: string | null
          tin?: string | null
          updated_at?: string
          updated_by?: string | null
          vat_registered?: boolean
          website?: string | null
        }
        Update: {
          address?: string | null
          bank_account_name?: string | null
          bank_account_number?: string | null
          bank_branch?: string | null
          bank_name?: string | null
          bank_swift?: string | null
          books_start_date?: string | null
          company_name?: string
          default_vat_rate?: number
          email?: string | null
          finance_contact_email?: string | null
          finance_contact_name?: string | null
          finance_contact_phone?: string | null
          financial_year_start?: string | null
          id?: number
          invoice_due_days?: number
          invoice_terms?: string | null
          momo_code?: string | null
          momo_name?: string | null
          momo_network?: string | null
          nssf_number?: string | null
          phone?: string | null
          receipt_note?: string | null
          reg_number?: string | null
          signatory_name?: string | null
          signatory_title?: string | null
          tin?: string | null
          updated_at?: string
          updated_by?: string | null
          vat_registered?: boolean
          website?: string | null
        }
        Relationships: []
      }
      document_sequences: {
        Row: {
          code: string
          letter: string
          n: number
          yy: number
        }
        ComputedFields: never
        Insert: {
          code: string
          letter?: string
          n?: number
          yy: number
        }
        Update: {
          code?: string
          letter?: string
          n?: number
          yy?: number
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      equipment: {
        Row: {
          active: boolean
          category: string
          condition: string
          created_at: string
          created_by: string | null
          id: string
          name: string
          notes: string | null
          photo_path: string | null
          quantity: number
          serial_no: string | null
          updated_at: string
          value_ugx: number | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category?: string
          condition?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          notes?: string | null
          photo_path?: string | null
          quantity?: number
          serial_no?: string | null
          updated_at?: string
          value_ugx?: number | null
        }
        Update: {
          active?: boolean
          category?: string
          condition?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          notes?: string | null
          photo_path?: string | null
          quantity?: number
          serial_no?: string | null
          updated_at?: string
          value_ugx?: number | null
        }
        Relationships: []
      }
      events: {
        Row: {
          age_limit: number | null
          airtel_number: string | null
          cover_url: string | null
          created_at: string
          created_by: string | null
          description: string | null
          ends_at: string | null
          gallery: string[]
          id: string
          manual_enabled: boolean
          momo_number: string | null
          organizer_name: string | null
          organizer_socials: NonNullable<Json>
          pesapal_enabled: boolean
          policy: string | null
          poster_url: string | null
          published: boolean
          sender_from_email: string
          sender_from_name: string
          slug: string
          starts_at: string
          ticket_template_fields: NonNullable<Json>
          ticket_template_url: string | null
          title: string
          updated_at: string
          venue: string | null
        }
        ComputedFields: never
        Insert: {
          age_limit?: number | null
          airtel_number?: string | null
          cover_url?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          ends_at?: string | null
          gallery?: string[]
          id?: string
          manual_enabled?: boolean
          momo_number?: string | null
          organizer_name?: string | null
          organizer_socials?: NonNullable<Json>
          pesapal_enabled?: boolean
          policy?: string | null
          poster_url?: string | null
          published?: boolean
          sender_from_email?: string
          sender_from_name?: string
          slug: string
          starts_at: string
          ticket_template_fields?: NonNullable<Json>
          ticket_template_url?: string | null
          title: string
          updated_at?: string
          venue?: string | null
        }
        Update: {
          age_limit?: number | null
          airtel_number?: string | null
          cover_url?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          ends_at?: string | null
          gallery?: string[]
          id?: string
          manual_enabled?: boolean
          momo_number?: string | null
          organizer_name?: string | null
          organizer_socials?: NonNullable<Json>
          pesapal_enabled?: boolean
          policy?: string | null
          poster_url?: string | null
          published?: boolean
          sender_from_email?: string
          sender_from_name?: string
          slug?: string
          starts_at?: string
          ticket_template_fields?: NonNullable<Json>
          ticket_template_url?: string | null
          title?: string
          updated_at?: string
          venue?: string | null
        }
        Relationships: []
      }
      finance_audit: {
        Row: {
          action: string
          actor: string | null
          after: Json | null
          before: Json | null
          created_at: string
          id: string
          row_id: string
          table_name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string
          id?: string
          row_id: string
          table_name: string
        }
        Update: {
          action?: string
          actor?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string
          id?: string
          row_id?: string
          table_name?: string
        }
        Relationships: []
      }
      finance_settings: {
        Row: {
          dual_pin_threshold_ugx: number
          id: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          dual_pin_threshold_ugx?: number
          id?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          dual_pin_threshold_ugx?: number
          id?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      finance_weekly_packs: {
        Row: {
          approved_by: string | null
          created_at: string
          id: string
          metrics: NonNullable<Json>
          note: string | null
          sent_at: string | null
          status: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          approved_by?: string | null
          created_at?: string
          id?: string
          metrics?: NonNullable<Json>
          note?: string | null
          sent_at?: string | null
          status?: string
          week_start: string
        }
        Update: {
          approved_by?: string | null
          created_at?: string
          id?: string
          metrics?: NonNullable<Json>
          note?: string | null
          sent_at?: string | null
          status?: string
          week_start?: string
        }
        Relationships: []
      }
      inbox_messages: {
        Row: {
          audience: string
          author: string | null
          body: string | null
          content_id: string | null
          created_at: string
          id: string
          kind: string
          link_path: string | null
          parent_id: string | null
          resident_id: string | null
          shoot_day_id: string | null
          subject: string
          target_role: Database["public"]["Enums"]["app_role"] | null
          target_user: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          author?: string | null
          body?: string | null
          content_id?: string | null
          created_at?: string
          id?: string
          kind?: string
          link_path?: string | null
          parent_id?: string | null
          resident_id?: string | null
          shoot_day_id?: string | null
          subject: string
          target_role?: Database["public"]["Enums"]["app_role"] | null
          target_user?: string | null
          updated_at?: string
        }
        Update: {
          audience?: string
          author?: string | null
          body?: string | null
          content_id?: string | null
          created_at?: string
          id?: string
          kind?: string
          link_path?: string | null
          parent_id?: string | null
          resident_id?: string | null
          shoot_day_id?: string | null
          subject?: string
          target_role?: Database["public"]["Enums"]["app_role"] | null
          target_user?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inbox_messages_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inbox_messages_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "inbox_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inbox_messages_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inbox_messages_shoot_day_id_fkey"
            columns: ["shoot_day_id"]
            isOneToOne: false
            referencedRelation: "shoot_days"
            referencedColumns: ["id"]
          },
        ]
      }
      inbox_reads: {
        Row: {
          created_at: string
          id: string
          message_id: string
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message_id: string
          read_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message_id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inbox_reads_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "inbox_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_counters: {
        Row: {
          n: number
          period: string
        }
        ComputedFields: never
        Insert: {
          n?: number
          period: string
        }
        Update: {
          n?: number
          period?: string
        }
        Relationships: []
      }
      invoice_lines: {
        Row: {
          amount_ugx: number
          created_at: string
          description: string
          id: string
          invoice_id: string
          qty: number
          sort: number
          unit_price_ugx: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_ugx?: number
          created_at?: string
          description: string
          id?: string
          invoice_id: string
          qty?: number
          sort?: number
          unit_price_ugx?: number
          updated_at?: string
        }
        Update: {
          amount_ugx?: number
          created_at?: string
          description?: string
          id?: string
          invoice_id?: string
          qty?: number
          sort?: number
          unit_price_ugx?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoice_lines_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          amount_paid_ugx: number
          approved_at: string | null
          approved_by: string | null
          cash_request_id: string | null
          category: string
          contract_id: string | null
          created_at: string
          created_by: string | null
          direction: string
          due_date: string | null
          file_path: string | null
          id: string
          issue_date: string
          last_emailed_at: string | null
          last_emailed_to: string | null
          legacy_number: string | null
          next_run_on: string | null
          note: string | null
          number: string | null
          party_kind: string
          party_name: string
          payment_run_line_id: string | null
          period_label: string | null
          recur_day: number | null
          recur_parent_id: string | null
          recurring: boolean
          resident_contract_id: string | null
          resident_id: string | null
          sent_at: string | null
          status: string
          subtotal_ugx: number
          talent_booking_id: string | null
          total_ugx: number
          updated_at: string
          vat_rate: number
          vat_ugx: number
        }
        ComputedFields: never
        Insert: {
          amount_paid_ugx?: number
          approved_at?: string | null
          approved_by?: string | null
          cash_request_id?: string | null
          category?: string
          contract_id?: string | null
          created_at?: string
          created_by?: string | null
          direction: string
          due_date?: string | null
          file_path?: string | null
          id?: string
          issue_date?: string
          last_emailed_at?: string | null
          last_emailed_to?: string | null
          legacy_number?: string | null
          next_run_on?: string | null
          note?: string | null
          number?: string | null
          party_kind?: string
          party_name: string
          payment_run_line_id?: string | null
          period_label?: string | null
          recur_day?: number | null
          recur_parent_id?: string | null
          recurring?: boolean
          resident_contract_id?: string | null
          resident_id?: string | null
          sent_at?: string | null
          status?: string
          subtotal_ugx?: number
          talent_booking_id?: string | null
          total_ugx?: number
          updated_at?: string
          vat_rate?: number
          vat_ugx?: number
        }
        Update: {
          amount_paid_ugx?: number
          approved_at?: string | null
          approved_by?: string | null
          cash_request_id?: string | null
          category?: string
          contract_id?: string | null
          created_at?: string
          created_by?: string | null
          direction?: string
          due_date?: string | null
          file_path?: string | null
          id?: string
          issue_date?: string
          last_emailed_at?: string | null
          last_emailed_to?: string | null
          legacy_number?: string | null
          next_run_on?: string | null
          note?: string | null
          number?: string | null
          party_kind?: string
          party_name?: string
          payment_run_line_id?: string | null
          period_label?: string | null
          recur_day?: number | null
          recur_parent_id?: string | null
          recurring?: boolean
          resident_contract_id?: string | null
          resident_id?: string | null
          sent_at?: string | null
          status?: string
          subtotal_ugx?: number
          talent_booking_id?: string | null
          total_ugx?: number
          updated_at?: string
          vat_rate?: number
          vat_ugx?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoices_cash_request_id_fkey"
            columns: ["cash_request_id"]
            isOneToOne: true
            referencedRelation: "cash_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_payment_run_line_id_fkey"
            columns: ["payment_run_line_id"]
            isOneToOne: true
            referencedRelation: "payment_run_lines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_recur_parent_id_fkey"
            columns: ["recur_parent_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_resident_contract_id_fkey"
            columns: ["resident_contract_id"]
            isOneToOne: false
            referencedRelation: "resident_contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_talent_booking_id_fkey"
            columns: ["talent_booking_id"]
            isOneToOne: true
            referencedRelation: "talent_bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      kpi_allowances: {
        Row: {
          created_at: string
          data_ugx: number
          id: string
          month: string
          note: string | null
          shoot_days: number
          transport_ugx: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_ugx?: number
          id?: string
          month: string
          note?: string | null
          shoot_days?: number
          transport_ugx?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          data_ugx?: number
          id?: string
          month?: string
          note?: string | null
          shoot_days?: number
          transport_ugx?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      kpi_contract_bonuses: {
        Row: {
          amount_ugx: number
          confirmed_by: string | null
          contract_id: string | null
          contract_value_ugx: number
          created_at: string
          id: string
          kind: string
          month: string
          note: string | null
          percent: number
          resident_id: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_ugx?: number
          confirmed_by?: string | null
          contract_id?: string | null
          contract_value_ugx?: number
          created_at?: string
          id?: string
          kind: string
          month: string
          note?: string | null
          percent: number
          resident_id?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_ugx?: number
          confirmed_by?: string | null
          contract_id?: string | null
          contract_value_ugx?: number
          created_at?: string
          id?: string
          kind?: string
          month?: string
          note?: string | null
          percent?: number
          resident_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kpi_contract_bonuses_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
        ]
      }
      kpi_month_close: {
        Row: {
          closed_by: string | null
          created_at: string
          month: string
          snapshot: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          closed_by?: string | null
          created_at?: string
          month: string
          snapshot?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          closed_by?: string | null
          created_at?: string
          month?: string
          snapshot?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      kpi_settings: {
        Row: {
          contract_end_pct: number
          created_at: string
          head_bonus_pct: number
          hit_bonus_pct: number
          id: boolean
          miss_penalty_pct: number
          renewal_pct: number
          updated_at: string
          updated_by: string | null
          weights: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          contract_end_pct?: number
          created_at?: string
          head_bonus_pct?: number
          hit_bonus_pct?: number
          id?: boolean
          miss_penalty_pct?: number
          renewal_pct?: number
          updated_at?: string
          updated_by?: string | null
          weights?: NonNullable<Json>
        }
        Update: {
          contract_end_pct?: number
          created_at?: string
          head_bonus_pct?: number
          hit_bonus_pct?: number
          id?: boolean
          miss_penalty_pct?: number
          renewal_pct?: number
          updated_at?: string
          updated_by?: string | null
          weights?: NonNullable<Json>
        }
        Relationships: []
      }
      kpi_targets: {
        Row: {
          approval_state: string
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string | null
          id: string
          label: string | null
          manual_actual: number | null
          metric: string
          month: string
          target_value: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          approval_state?: string
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          label?: string | null
          manual_actual?: number | null
          metric: string
          month: string
          target_value?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          approval_state?: string
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          label?: string | null
          manual_actual?: number | null
          metric?: string
          month?: string
          target_value?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      leadership_task_activity: {
        Row: {
          actor_user_id: string | null
          created_at: string
          detail: string | null
          event_type: string
          id: string
          task_id: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          created_at?: string
          detail?: string | null
          event_type: string
          id?: string
          task_id: string
        }
        Update: {
          actor_user_id?: string | null
          created_at?: string
          detail?: string | null
          event_type?: string
          id?: string
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "leadership_task_activity_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "leadership_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      leadership_task_assignees: {
        Row: {
          assigned_at: string
          id: string
          task_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string
          id?: string
          task_id: string
          user_id: string
        }
        Update: {
          assigned_at?: string
          id?: string
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "leadership_task_assignees_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "leadership_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      leadership_task_evidence: {
        Row: {
          added_by: string
          created_at: string
          id: string
          kind: string
          label: string
          storage_path: string | null
          task_id: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          added_by: string
          created_at?: string
          id?: string
          kind: string
          label: string
          storage_path?: string | null
          task_id: string
          url?: string | null
        }
        Update: {
          added_by?: string
          created_at?: string
          id?: string
          kind?: string
          label?: string
          storage_path?: string | null
          task_id?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leadership_task_evidence_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "leadership_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      leadership_tasks: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          assigned_by: string
          cancelled_at: string | null
          clarification_request: string | null
          created_at: string
          due_at: string | null
          entity_id: string | null
          entity_type: string | null
          id: string
          instruction: string
          leader_feedback: string | null
          priority: string
          private_notes: string | null
          require_file_or_link: boolean
          require_signoff: boolean
          require_written_update: boolean
          resident_id: string | null
          status: string
          submitted_at: string | null
          submitted_update: string | null
          task_type: string
          title: string
          updated_at: string
          work_path: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          assigned_by: string
          cancelled_at?: string | null
          clarification_request?: string | null
          created_at?: string
          due_at?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          instruction: string
          leader_feedback?: string | null
          priority?: string
          private_notes?: string | null
          require_file_or_link?: boolean
          require_signoff?: boolean
          require_written_update?: boolean
          resident_id?: string | null
          status?: string
          submitted_at?: string | null
          submitted_update?: string | null
          task_type?: string
          title: string
          updated_at?: string
          work_path?: string | null
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          assigned_by?: string
          cancelled_at?: string | null
          clarification_request?: string | null
          created_at?: string
          due_at?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          instruction?: string
          leader_feedback?: string | null
          priority?: string
          private_notes?: string | null
          require_file_or_link?: boolean
          require_signoff?: boolean
          require_written_update?: boolean
          resident_id?: string | null
          status?: string
          submitted_at?: string | null
          submitted_update?: string | null
          task_type?: string
          title?: string
          updated_at?: string
          work_path?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leadership_tasks_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
        ]
      }
      legacy_ledger: {
        Row: {
          corrected_category: string | null
          corrected_direction: string | null
          created_at: string
          description: string | null
          entry_date: string | null
          flag_note: string | null
          flags: string[]
          id: string
          money_in: number
          money_out: number
          original_id: string | null
          row_no: number
          sheet_balance: number | null
          sheet_type: string | null
          source: string
          system_id: string | null
        }
        ComputedFields: never
        Insert: {
          corrected_category?: string | null
          corrected_direction?: string | null
          created_at?: string
          description?: string | null
          entry_date?: string | null
          flag_note?: string | null
          flags?: string[]
          id?: string
          money_in?: number
          money_out?: number
          original_id?: string | null
          row_no: number
          sheet_balance?: number | null
          sheet_type?: string | null
          source?: string
          system_id?: string | null
        }
        Update: {
          corrected_category?: string | null
          corrected_direction?: string | null
          created_at?: string
          description?: string | null
          entry_date?: string | null
          flag_note?: string | null
          flags?: string[]
          id?: string
          money_in?: number
          money_out?: number
          original_id?: string | null
          row_no?: number
          sheet_balance?: number | null
          sheet_type?: string | null
          source?: string
          system_id?: string | null
        }
        Relationships: []
      }
      legacy_payroll: {
        Row: {
          account_name: string | null
          account_number: string | null
          amount_ugx: number
          approved_by: string | null
          channel: string | null
          charges_ugx: number
          contacted_by: string | null
          created_at: string
          flag_note: string | null
          flags: string[]
          full_name: string
          id: string
          line_no: number
          processed_by: string | null
          role: string | null
          run_date: string | null
          run_label: string
          with_charges_ugx: number
        }
        ComputedFields: never
        Insert: {
          account_name?: string | null
          account_number?: string | null
          amount_ugx?: number
          approved_by?: string | null
          channel?: string | null
          charges_ugx?: number
          contacted_by?: string | null
          created_at?: string
          flag_note?: string | null
          flags?: string[]
          full_name: string
          id?: string
          line_no: number
          processed_by?: string | null
          role?: string | null
          run_date?: string | null
          run_label: string
          with_charges_ugx?: number
        }
        Update: {
          account_name?: string | null
          account_number?: string | null
          amount_ugx?: number
          approved_by?: string | null
          channel?: string | null
          charges_ugx?: number
          contacted_by?: string | null
          created_at?: string
          flag_note?: string | null
          flags?: string[]
          full_name?: string
          id?: string
          line_no?: number
          processed_by?: string | null
          role?: string | null
          run_date?: string | null
          run_label?: string
          with_charges_ugx?: number
        }
        Relationships: []
      }
      legal_documents: {
        Row: {
          category: string
          created_at: string
          created_by: string | null
          file_path: string | null
          id: string
          notes: string | null
          title: string
          updated_at: string
          version: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          created_by?: string | null
          file_path?: string | null
          id?: string
          notes?: string | null
          title: string
          updated_at?: string
          version?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string | null
          file_path?: string | null
          id?: string
          notes?: string | null
          title?: string
          updated_at?: string
          version?: string | null
        }
        Relationships: []
      }
      loan_repayments: {
        Row: {
          amount_ugx: number
          created_at: string
          created_by: string | null
          due_on: string | null
          id: string
          loan_id: string
          note: string | null
          paid_on: string | null
          transaction_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_ugx: number
          created_at?: string
          created_by?: string | null
          due_on?: string | null
          id?: string
          loan_id: string
          note?: string | null
          paid_on?: string | null
          transaction_id?: string | null
          updated_at?: string
        }
        Update: {
          amount_ugx?: number
          created_at?: string
          created_by?: string | null
          due_on?: string | null
          id?: string
          loan_id?: string
          note?: string | null
          paid_on?: string | null
          transaction_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "loan_repayments_loan_id_fkey"
            columns: ["loan_id"]
            isOneToOne: false
            referencedRelation: "loans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loan_repayments_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      loans: {
        Row: {
          agreed_total_ugx: number | null
          counterparty_kind: string
          counterparty_name: string
          counterparty_user_id: string | null
          created_at: string
          created_by: string | null
          direction: string
          founder_approved_at: string | null
          founder_approved_by: string | null
          id: string
          md_approved_at: string | null
          md_approved_by: string | null
          principal_ugx: number
          purpose: string | null
          schedule_note: string | null
          start_on: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agreed_total_ugx?: number | null
          counterparty_kind?: string
          counterparty_name: string
          counterparty_user_id?: string | null
          created_at?: string
          created_by?: string | null
          direction?: string
          founder_approved_at?: string | null
          founder_approved_by?: string | null
          id?: string
          md_approved_at?: string | null
          md_approved_by?: string | null
          principal_ugx: number
          purpose?: string | null
          schedule_note?: string | null
          start_on?: string
          status?: string
          updated_at?: string
        }
        Update: {
          agreed_total_ugx?: number | null
          counterparty_kind?: string
          counterparty_name?: string
          counterparty_user_id?: string | null
          created_at?: string
          created_by?: string | null
          direction?: string
          founder_approved_at?: string | null
          founder_approved_by?: string | null
          id?: string
          md_approved_at?: string | null
          md_approved_by?: string | null
          principal_ugx?: number
          purpose?: string | null
          schedule_note?: string | null
          start_on?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          body: string
          created_at: string
          id: string
          read_at: string | null
          resident_id: string
          sender_role: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          read_at?: string | null
          resident_id: string
          sender_role: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          read_at?: string | null
          resident_id?: string
          sender_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
        ]
      }
      money_changes: {
        Row: {
          actor: string | null
          at: string
          audience: string
          body: string
          digest: boolean
          id: number
          kind: string
          path: string
          skip: string | null
          title: string
          told_at: string | null
          tx: number
        }
        ComputedFields: never
        Insert: {
          actor?: string | null
          at?: string
          audience: string
          body?: string
          digest?: boolean
          id?: never
          kind: string
          path: string
          skip?: string | null
          title: string
          told_at?: string | null
          tx?: number
        }
        Update: {
          actor?: string | null
          at?: string
          audience?: string
          body?: string
          digest?: boolean
          id?: never
          kind?: string
          path?: string
          skip?: string | null
          title?: string
          told_at?: string | null
          tx?: number
        }
        Relationships: []
      }
      orders: {
        Row: {
          admin_notes: string | null
          amount_ugx: number
          buyer_age: number | null
          buyer_email: string
          buyer_name: string
          buyer_phone: string
          created_at: string
          deleted_at: string | null
          event_id: string
          id: string
          manual_confirmed_at: string | null
          manual_confirmed_by: string | null
          manual_provider: string | null
          manual_tid: string | null
          paid_at: string | null
          payment_method: string
          pesapal_merchant_reference: string | null
          pesapal_tracking_id: string | null
          status: string
          tickets_emailed_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          amount_ugx: number
          buyer_age?: number | null
          buyer_email: string
          buyer_name: string
          buyer_phone: string
          created_at?: string
          deleted_at?: string | null
          event_id: string
          id?: string
          manual_confirmed_at?: string | null
          manual_confirmed_by?: string | null
          manual_provider?: string | null
          manual_tid?: string | null
          paid_at?: string | null
          payment_method?: string
          pesapal_merchant_reference?: string | null
          pesapal_tracking_id?: string | null
          status?: string
          tickets_emailed_at?: string | null
          updated_at?: string
        }
        Update: {
          admin_notes?: string | null
          amount_ugx?: number
          buyer_age?: number | null
          buyer_email?: string
          buyer_name?: string
          buyer_phone?: string
          created_at?: string
          deleted_at?: string | null
          event_id?: string
          id?: string
          manual_confirmed_at?: string | null
          manual_confirmed_by?: string | null
          manual_provider?: string | null
          manual_tid?: string | null
          paid_at?: string | null
          payment_method?: string
          pesapal_merchant_reference?: string | null
          pesapal_tracking_id?: string | null
          status?: string
          tickets_emailed_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      partnerships: {
        Row: {
          created_at: string
          created_by: string | null
          ends_on: string | null
          file_path: string | null
          id: string
          name: string
          notes: string | null
          owner_user_id: string | null
          partner_contact: string | null
          split_kind: string
          split_value: number | null
          starts_on: string | null
          status: string
          terms: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          ends_on?: string | null
          file_path?: string | null
          id?: string
          name: string
          notes?: string | null
          owner_user_id?: string | null
          partner_contact?: string | null
          split_kind?: string
          split_value?: number | null
          starts_on?: string | null
          status?: string
          terms?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          ends_on?: string | null
          file_path?: string | null
          id?: string
          name?: string
          notes?: string | null
          owner_user_id?: string | null
          partner_contact?: string | null
          split_kind?: string
          split_value?: number | null
          starts_on?: string | null
          status?: string
          terms?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      payment_pins: {
        Row: {
          created_at: string
          failed_count: number
          locked_until: string | null
          pin_hash: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          failed_count?: number
          locked_until?: string | null
          pin_hash: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          failed_count?: number
          locked_until?: string | null
          pin_hash?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      payment_run_lines: {
        Row: {
          amount_ugx: number
          category: string
          created_at: string
          id: string
          note: string | null
          payee_kind: string
          payee_name: string
          payee_user_id: string | null
          recurring_id: string | null
          run_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_ugx: number
          category?: string
          created_at?: string
          id?: string
          note?: string | null
          payee_kind?: string
          payee_name: string
          payee_user_id?: string | null
          recurring_id?: string | null
          run_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          amount_ugx?: number
          category?: string
          created_at?: string
          id?: string
          note?: string | null
          payee_kind?: string
          payee_name?: string
          payee_user_id?: string | null
          recurring_id?: string | null
          run_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_run_lines_recurring_id_fkey"
            columns: ["recurring_id"]
            isOneToOne: false
            referencedRelation: "recurring_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_run_lines_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "payment_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_runs: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          built_at: string
          created_at: string
          id: string
          month: string
          status: string
          submitted_at: string | null
          submitted_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          built_at?: string
          created_at?: string
          id?: string
          month: string
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          built_at?: string
          created_at?: string
          id?: string
          month?: string
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      period_closes: {
        Row: {
          created_at: string
          finance_signed_at: string | null
          finance_signed_by: string | null
          founder_signed_at: string | null
          founder_signed_by: string | null
          locked: boolean
          month: string
          note: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          finance_signed_at?: string | null
          finance_signed_by?: string | null
          founder_signed_at?: string | null
          founder_signed_by?: string | null
          locked?: boolean
          month: string
          note?: string | null
        }
        Update: {
          created_at?: string
          finance_signed_at?: string | null
          finance_signed_by?: string | null
          founder_signed_at?: string | null
          founder_signed_by?: string | null
          locked?: boolean
          month?: string
          note?: string | null
        }
        Relationships: []
      }
      personal_todos: {
        Row: {
          created_at: string
          done_at: string | null
          due_date: string | null
          due_time: string | null
          id: string
          note: string | null
          owner_user_id: string
          remind_minutes: number | null
          repeat: string
          repeat_dom: number | null
          snoozed_until: string | null
          source_ref: string | null
          timezone: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          done_at?: string | null
          due_date?: string | null
          due_time?: string | null
          id?: string
          note?: string | null
          owner_user_id?: string
          remind_minutes?: number | null
          repeat?: string
          repeat_dom?: number | null
          snoozed_until?: string | null
          source_ref?: string | null
          timezone?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          done_at?: string | null
          due_date?: string | null
          due_time?: string | null
          id?: string
          note?: string | null
          owner_user_id?: string
          remind_minutes?: number | null
          repeat?: string
          repeat_dom?: number | null
          snoozed_until?: string | null
          source_ref?: string | null
          timezone?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      production_fund_budgets: {
        Row: {
          approved_limit_ugx: number | null
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision_note: string | null
          estimate_note: string | null
          estimate_ugx: number
          id: string
          month: string
          status: string
          submitted_at: string
          submitted_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_limit_ugx?: number | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          estimate_note?: string | null
          estimate_ugx?: number
          id?: string
          month: string
          status?: string
          submitted_at?: string
          submitted_by?: string | null
          updated_at?: string
        }
        Update: {
          approved_limit_ugx?: number | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          estimate_note?: string | null
          estimate_ugx?: number
          id?: string
          month?: string
          status?: string
          submitted_at?: string
          submitted_by?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      production_fund_requests: {
        Row: {
          amount_ugx: number
          budget_id: string
          decline_reason: string | null
          doc_number: string | null
          id: string
          purpose: string
          requested_at: string
          requested_by: string | null
          status: string
          transfer_group_id: string | null
          transferred_at: string | null
          transferred_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount_ugx: number
          budget_id: string
          decline_reason?: string | null
          doc_number?: string | null
          id?: string
          purpose: string
          requested_at?: string
          requested_by?: string | null
          status?: string
          transfer_group_id?: string | null
          transferred_at?: string | null
          transferred_by?: string | null
        }
        Update: {
          amount_ugx?: number
          budget_id?: string
          decline_reason?: string | null
          doc_number?: string | null
          id?: string
          purpose?: string
          requested_at?: string
          requested_by?: string | null
          status?: string
          transfer_group_id?: string | null
          transferred_at?: string | null
          transferred_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "production_fund_requests_budget_id_fkey"
            columns: ["budget_id"]
            isOneToOne: false
            referencedRelation: "production_fund_budgets"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          aspect_ratio: string
          client: string
          cover_url: string
          created_at: string
          description: string | null
          display_order: number
          external_url: string | null
          gallery_urls: string[]
          id: string
          tag: string
          title: string
          updated_at: string
          year: string
          youtube_url: string | null
        }
        ComputedFields: never
        Insert: {
          aspect_ratio?: string
          client: string
          cover_url: string
          created_at?: string
          description?: string | null
          display_order?: number
          external_url?: string | null
          gallery_urls?: string[]
          id?: string
          tag: string
          title: string
          updated_at?: string
          year: string
          youtube_url?: string | null
        }
        Update: {
          aspect_ratio?: string
          client?: string
          cover_url?: string
          created_at?: string
          description?: string | null
          display_order?: number
          external_url?: string | null
          gallery_urls?: string[]
          id?: string
          tag?: string
          title?: string
          updated_at?: string
          year?: string
          youtube_url?: string | null
        }
        Relationships: []
      }
      push_delivery_log: {
        Row: {
          created_at: string
          device_id: string | null
          error_detail: string | null
          id: string
          outbox_id: string
          provider_status: number | null
          recipient_user_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_id?: string | null
          error_detail?: string | null
          id?: string
          outbox_id: string
          provider_status?: number | null
          recipient_user_id: string
          status: string
        }
        Update: {
          created_at?: string
          device_id?: string | null
          error_detail?: string | null
          id?: string
          outbox_id?: string
          provider_status?: number | null
          recipient_user_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_delivery_log_device_id_fkey"
            columns: ["device_id"]
            isOneToOne: false
            referencedRelation: "push_devices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_delivery_log_outbox_id_fkey"
            columns: ["outbox_id"]
            isOneToOne: false
            referencedRelation: "push_outbox"
            referencedColumns: ["id"]
          },
        ]
      }
      push_devices: {
        Row: {
          active: boolean
          created_at: string
          device_label: string | null
          id: string
          last_seen_at: string
          platform: string | null
          token: string
          updated_at: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          device_label?: string | null
          id?: string
          last_seen_at?: string
          platform?: string | null
          token: string
          updated_at?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          device_label?: string | null
          id?: string
          last_seen_at?: string
          platform?: string | null
          token?: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      push_outbox: {
        Row: {
          actor_user_id: string | null
          attempts: number
          available_at: string
          body: string
          category: string
          created_at: string
          entity_id: string | null
          entity_type: string | null
          event_key: string
          event_type: string
          id: string
          last_error: string | null
          path: string
          processed_at: string | null
          recipient_user_id: string
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          attempts?: number
          available_at?: string
          body: string
          category: string
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          event_key: string
          event_type: string
          id?: string
          last_error?: string | null
          path?: string
          processed_at?: string | null
          recipient_user_id: string
          status?: string
          title: string
        }
        Update: {
          actor_user_id?: string | null
          attempts?: number
          available_at?: string
          body?: string
          category?: string
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          event_key?: string
          event_type?: string
          id?: string
          last_error?: string | null
          path?: string
          processed_at?: string | null
          recipient_user_id?: string
          status?: string
          title?: string
        }
        Relationships: []
      }
      push_preferences: {
        Row: {
          approvals_enabled: boolean
          communications_enabled: boolean
          created_at: string
          finance_enabled: boolean
          morning_list_enabled: boolean
          tasks_enabled: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          approvals_enabled?: boolean
          communications_enabled?: boolean
          created_at?: string
          finance_enabled?: boolean
          morning_list_enabled?: boolean
          tasks_enabled?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          approvals_enabled?: boolean
          communications_enabled?: boolean
          created_at?: string
          finance_enabled?: boolean
          morning_list_enabled?: boolean
          tasks_enabled?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      recurring_payments: {
        Row: {
          active: boolean
          amount_ugx: number
          category: string
          created_at: string
          created_by: string | null
          day_of_month: number
          id: string
          notes: string | null
          payee_kind: string
          payee_name: string
          payee_user_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          amount_ugx: number
          category?: string
          created_at?: string
          created_by?: string | null
          day_of_month?: number
          id?: string
          notes?: string | null
          payee_kind?: string
          payee_name: string
          payee_user_id?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          amount_ugx?: number
          category?: string
          created_at?: string
          created_by?: string | null
          day_of_month?: number
          id?: string
          notes?: string | null
          payee_kind?: string
          payee_name?: string
          payee_user_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      resident_contacts: {
        Row: {
          created_at: string
          created_by: string
          email: string | null
          id: string
          is_primary: boolean
          name: string
          phone: string | null
          receives_billing: boolean
          resident_id: string
          role_title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          email?: string | null
          id?: string
          is_primary?: boolean
          name: string
          phone?: string | null
          receives_billing?: boolean
          resident_id: string
          role_title?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          email?: string | null
          id?: string
          is_primary?: boolean
          name?: string
          phone?: string | null
          receives_billing?: boolean
          resident_id?: string
          role_title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "resident_contacts_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
        ]
      }
      resident_contracts: {
        Row: {
          approval_state: string
          approved_at: string | null
          approved_by: string | null
          client_signatory: string | null
          completed_at: string | null
          contract_type: string | null
          created_at: string
          created_by: string | null
          due_days: number | null
          ends_on: string | null
          file_path: string | null
          id: string
          invoice_day: number | null
          is_historical: boolean
          legal_verified_at: string | null
          legal_verified_by: string | null
          monthly_retainer_ugx: number | null
          months: number | null
          notes: string | null
          notice_days: number | null
          paid_before_note: string | null
          paid_before_set_at: string | null
          paid_before_set_by: string | null
          paid_before_system_ugx: number
          payment_terms: string | null
          renewal_alerted_at: string | null
          renewal_due_on: string | null
          renewal_terms: string | null
          renewed_from_id: string | null
          resident_id: string
          return_note: string | null
          services: NonNullable<Json>
          site99_signatory: string | null
          starts_on: string | null
          status: string
          submitted_at: string | null
          submitted_by: string | null
          title: string
          updated_at: string
          updated_by: string | null
          value_ugx: number | null
          vat_mode: string
          contract_effective_status: string | null
        }
        ComputedFields: "contract_effective_status"
        Insert: {
          approval_state?: string
          approved_at?: string | null
          approved_by?: string | null
          client_signatory?: string | null
          completed_at?: string | null
          contract_type?: string | null
          created_at?: string
          created_by?: string | null
          due_days?: number | null
          ends_on?: string | null
          file_path?: string | null
          id?: string
          invoice_day?: number | null
          is_historical?: boolean
          legal_verified_at?: string | null
          legal_verified_by?: string | null
          monthly_retainer_ugx?: number | null
          months?: number | null
          notes?: string | null
          notice_days?: number | null
          paid_before_note?: string | null
          paid_before_set_at?: string | null
          paid_before_set_by?: string | null
          paid_before_system_ugx?: number
          payment_terms?: string | null
          renewal_alerted_at?: string | null
          renewal_due_on?: never
          renewal_terms?: string | null
          renewed_from_id?: string | null
          resident_id: string
          return_note?: string | null
          services?: NonNullable<Json>
          site99_signatory?: string | null
          starts_on?: string | null
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          title: string
          updated_at?: string
          updated_by?: string | null
          value_ugx?: number | null
          vat_mode?: string
        }
        Update: {
          approval_state?: string
          approved_at?: string | null
          approved_by?: string | null
          client_signatory?: string | null
          completed_at?: string | null
          contract_type?: string | null
          created_at?: string
          created_by?: string | null
          due_days?: number | null
          ends_on?: string | null
          file_path?: string | null
          id?: string
          invoice_day?: number | null
          is_historical?: boolean
          legal_verified_at?: string | null
          legal_verified_by?: string | null
          monthly_retainer_ugx?: number | null
          months?: number | null
          notes?: string | null
          notice_days?: number | null
          paid_before_note?: string | null
          paid_before_set_at?: string | null
          paid_before_set_by?: string | null
          paid_before_system_ugx?: number
          payment_terms?: string | null
          renewal_alerted_at?: string | null
          renewal_due_on?: never
          renewal_terms?: string | null
          renewed_from_id?: string | null
          resident_id?: string
          return_note?: string | null
          services?: NonNullable<Json>
          site99_signatory?: string | null
          starts_on?: string | null
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          title?: string
          updated_at?: string
          updated_by?: string | null
          value_ugx?: number | null
          vat_mode?: string
        }
        Relationships: [
          {
            foreignKeyName: "resident_contracts_renewed_from_id_fkey"
            columns: ["renewed_from_id"]
            isOneToOne: false
            referencedRelation: "resident_contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resident_contracts_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
        ]
      }
      resident_onboarding_steps: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          completed_at: string | null
          completed_by: string | null
          created_at: string
          department: string
          due_on: string | null
          id: string
          note: string | null
          owner_user_id: string | null
          requires_md_approval: boolean
          resident_id: string
          sort: number
          status: string
          step_key: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          department: string
          due_on?: string | null
          id?: string
          note?: string | null
          owner_user_id?: string | null
          requires_md_approval?: boolean
          resident_id: string
          sort?: number
          status?: string
          step_key: string
          title: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          department?: string
          due_on?: string | null
          id?: string
          note?: string | null
          owner_user_id?: string | null
          requires_md_approval?: boolean
          resident_id?: string
          sort?: number
          status?: string
          step_key?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "resident_onboarding_steps_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
        ]
      }
      resident_projects: {
        Row: {
          created_at: string
          project_id: string
          resident_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          project_id: string
          resident_id: string
        }
        Update: {
          created_at?: string
          project_id?: string
          resident_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "resident_projects_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resident_projects_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
        ]
      }
      resident_users: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          id: string
          invited_at: string
          invited_by: string | null
          resident_id: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          id?: string
          invited_at?: string
          invited_by?: string | null
          resident_id: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          id?: string
          invited_at?: string
          invited_by?: string | null
          resident_id?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "resident_users_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
        ]
      }
      residents: {
        Row: {
          archived_at: string | null
          avatar_url: string | null
          billing_address: string | null
          billing_email: string | null
          category: string | null
          client_approves_content: boolean
          contact_user_id: string | null
          created_at: string
          display_order: number
          email: string | null
          handler_user_id: string | null
          id: string
          invited_at: string
          legal_name: string | null
          lifecycle_status: string
          name: string
          notes: string | null
          onboarded_at: string | null
          onboarding_started_at: string | null
          onboarding_status: string
          primary_email: string | null
          primary_phone: string | null
          retainer_ugx: number
          sales_owner_id: string | null
          since: string
          source: string | null
          status: string
          territory: string
          tin: string | null
          updated_at: string
          user_id: string | null
          visible: boolean
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          avatar_url?: string | null
          billing_address?: string | null
          billing_email?: string | null
          category?: string | null
          client_approves_content?: boolean
          contact_user_id?: string | null
          created_at?: string
          display_order?: number
          email?: string | null
          handler_user_id?: string | null
          id?: string
          invited_at?: string
          legal_name?: string | null
          lifecycle_status?: string
          name: string
          notes?: string | null
          onboarded_at?: string | null
          onboarding_started_at?: string | null
          onboarding_status?: string
          primary_email?: string | null
          primary_phone?: string | null
          retainer_ugx?: number
          sales_owner_id?: string | null
          since: string
          source?: string | null
          status?: string
          territory: string
          tin?: string | null
          updated_at?: string
          user_id?: string | null
          visible?: boolean
        }
        Update: {
          archived_at?: string | null
          avatar_url?: string | null
          billing_address?: string | null
          billing_email?: string | null
          category?: string | null
          client_approves_content?: boolean
          contact_user_id?: string | null
          created_at?: string
          display_order?: number
          email?: string | null
          handler_user_id?: string | null
          id?: string
          invited_at?: string
          legal_name?: string | null
          lifecycle_status?: string
          name?: string
          notes?: string | null
          onboarded_at?: string | null
          onboarding_started_at?: string | null
          onboarding_status?: string
          primary_email?: string | null
          primary_phone?: string | null
          retainer_ugx?: number
          sales_owner_id?: string | null
          since?: string
          source?: string | null
          status?: string
          territory?: string
          tin?: string | null
          updated_at?: string
          user_id?: string | null
          visible?: boolean
        }
        Relationships: []
      }
      responsibility_assignments: {
        Row: {
          active: boolean
          approval_authority: boolean
          backup_roles: Database["public"]["Enums"]["app_role"][]
          backup_user_ids: string[]
          created_at: string
          created_by: string
          department: string
          description: string | null
          id: string
          name: string
          primary_role: Database["public"]["Enums"]["app_role"] | null
          primary_user_id: string | null
          updated_at: string
          work_key: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          approval_authority?: boolean
          backup_roles?: Database["public"]["Enums"]["app_role"][]
          backup_user_ids?: string[]
          created_at?: string
          created_by?: string
          department: string
          description?: string | null
          id?: string
          name: string
          primary_role?: Database["public"]["Enums"]["app_role"] | null
          primary_user_id?: string | null
          updated_at?: string
          work_key: string
        }
        Update: {
          active?: boolean
          approval_authority?: boolean
          backup_roles?: Database["public"]["Enums"]["app_role"][]
          backup_user_ids?: string[]
          created_at?: string
          created_by?: string
          department?: string
          description?: string | null
          id?: string
          name?: string
          primary_role?: Database["public"]["Enums"]["app_role"] | null
          primary_user_id?: string | null
          updated_at?: string
          work_key?: string
        }
        Relationships: []
      }
      sales_activities: {
        Row: {
          actor_id: string
          created_at: string
          detail: string | null
          id: string
          kind: string
          metadata: NonNullable<Json>
          occurred_at: string
          opportunity_id: string
          summary: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string
          created_at?: string
          detail?: string | null
          id?: string
          kind: string
          metadata?: NonNullable<Json>
          occurred_at?: string
          opportunity_id: string
          summary: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          detail?: string | null
          id?: string
          kind?: string
          metadata?: NonNullable<Json>
          occurred_at?: string
          opportunity_id?: string
          summary?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_activities_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "sales_opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_assignments: {
        Row: {
          assigned_by: string
          assignment_role: string
          created_at: string
          id: string
          opportunity_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_by?: string
          assignment_role?: string
          created_at?: string
          id?: string
          opportunity_id: string
          user_id: string
        }
        Update: {
          assigned_by?: string
          assignment_role?: string
          created_at?: string
          id?: string
          opportunity_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_assignments_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "sales_opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_followups: {
        Row: {
          assigned_user_id: string
          calendar_item_id: string | null
          completed_at: string | null
          created_at: string
          created_by: string
          due_at: string
          id: string
          opportunity_id: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_user_id: string
          calendar_item_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string
          due_at: string
          id?: string
          opportunity_id: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          assigned_user_id?: string
          calendar_item_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string
          due_at?: string
          id?: string
          opportunity_id?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_followups_calendar_item_id_fkey"
            columns: ["calendar_item_id"]
            isOneToOne: false
            referencedRelation: "calendar_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_followups_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "sales_opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_offer_lines: {
        Row: {
          amount_ugx: number
          created_at: string
          description: string
          id: string
          offer_id: string
          quantity: number
          sort: number
          unit_price_ugx: number
        }
        ComputedFields: never
        Insert: {
          amount_ugx?: number
          created_at?: string
          description: string
          id?: string
          offer_id: string
          quantity?: number
          sort?: number
          unit_price_ugx?: number
        }
        Update: {
          amount_ugx?: number
          created_at?: string
          description?: string
          id?: string
          offer_id?: string
          quantity?: number
          sort?: number
          unit_price_ugx?: number
        }
        Relationships: [
          {
            foreignKeyName: "sales_offer_lines_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "sales_offers"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_offers: {
        Row: {
          accepted_at: string | null
          approval_instance_id: string | null
          created_at: string
          created_by: string
          discount_ugx: number
          id: string
          issued_at: string | null
          kind: string
          notes: string | null
          opportunity_id: string
          status: string
          subtotal_ugx: number
          terms: string | null
          title: string
          total_ugx: number
          updated_at: string
          valid_until: string | null
          vat_rate: number
          vat_ugx: number
          version: number
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          approval_instance_id?: string | null
          created_at?: string
          created_by?: string
          discount_ugx?: number
          id?: string
          issued_at?: string | null
          kind: string
          notes?: string | null
          opportunity_id: string
          status?: string
          subtotal_ugx?: number
          terms?: string | null
          title: string
          total_ugx?: number
          updated_at?: string
          valid_until?: string | null
          vat_rate?: number
          vat_ugx?: number
          version?: number
        }
        Update: {
          accepted_at?: string | null
          approval_instance_id?: string | null
          created_at?: string
          created_by?: string
          discount_ugx?: number
          id?: string
          issued_at?: string | null
          kind?: string
          notes?: string | null
          opportunity_id?: string
          status?: string
          subtotal_ugx?: number
          terms?: string | null
          title?: string
          total_ugx?: number
          updated_at?: string
          valid_until?: string | null
          vat_rate?: number
          vat_ugx?: number
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "sales_offers_approval_instance_id_fkey"
            columns: ["approval_instance_id"]
            isOneToOne: false
            referencedRelation: "approval_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_offers_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "sales_opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_opportunities: {
        Row: {
          contact_email: string | null
          contact_name: string | null
          contact_phone: string | null
          converted_resident_id: string | null
          created_at: string
          created_by: string
          expected_close: string | null
          id: string
          journey: string
          lost_at: string | null
          lost_reason: string | null
          next_action: string
          next_action_at: string
          notes: string | null
          organisation_name: string
          owner_user_id: string
          probability: number
          resident_id: string | null
          service: string | null
          source: string | null
          stage: string
          status: string
          updated_at: string
          value_ugx: number
          won_at: string | null
        }
        ComputedFields: never
        Insert: {
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          converted_resident_id?: string | null
          created_at?: string
          created_by?: string
          expected_close?: string | null
          id?: string
          journey?: string
          lost_at?: string | null
          lost_reason?: string | null
          next_action: string
          next_action_at: string
          notes?: string | null
          organisation_name: string
          owner_user_id?: string
          probability?: number
          resident_id?: string | null
          service?: string | null
          source?: string | null
          stage?: string
          status?: string
          updated_at?: string
          value_ugx?: number
          won_at?: string | null
        }
        Update: {
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          converted_resident_id?: string | null
          created_at?: string
          created_by?: string
          expected_close?: string | null
          id?: string
          journey?: string
          lost_at?: string | null
          lost_reason?: string | null
          next_action?: string
          next_action_at?: string
          notes?: string | null
          organisation_name?: string
          owner_user_id?: string
          probability?: number
          resident_id?: string | null
          service?: string | null
          source?: string | null
          stage?: string
          status?: string
          updated_at?: string
          value_ugx?: number
          won_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sales_opportunities_converted_resident_id_fkey"
            columns: ["converted_resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_opportunities_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_packages: {
        Row: {
          active: boolean
          created_at: string
          created_by: string
          description: string | null
          id: string
          name: string
          price_ugx: number
          service: string | null
          updated_at: string
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          name: string
          price_ugx?: number
          service?: string | null
          updated_at?: string
          vat_rate?: number
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          name?: string
          price_ugx?: number
          service?: string | null
          updated_at?: string
          vat_rate?: number
        }
        Relationships: []
      }
      sales_targets: {
        Row: {
          created_at: string
          created_by: string
          id: string
          month: string
          owner_user_id: string | null
          target_ugx: number
          target_wins: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          id?: string
          month: string
          owner_user_id?: string | null
          target_ugx?: number
          target_wins?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          month?: string
          owner_user_id?: string | null
          target_ugx?: number
          target_wins?: number
          updated_at?: string
        }
        Relationships: []
      }
      schedule_overrides: {
        Row: {
          approved_by: string
          blocked_resident_id: string | null
          blocked_user_id: string | null
          created_at: string
          id: string
          on_date: string
          reason: string
          shoot_day_id: string | null
        }
        ComputedFields: never
        Insert: {
          approved_by: string
          blocked_resident_id?: string | null
          blocked_user_id?: string | null
          created_at?: string
          id?: string
          on_date: string
          reason: string
          shoot_day_id?: string | null
        }
        Update: {
          approved_by?: string
          blocked_resident_id?: string | null
          blocked_user_id?: string | null
          created_at?: string
          id?: string
          on_date?: string
          reason?: string
          shoot_day_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "schedule_overrides_blocked_resident_id_fkey"
            columns: ["blocked_resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_overrides_shoot_day_id_fkey"
            columns: ["shoot_day_id"]
            isOneToOne: false
            referencedRelation: "shoot_days"
            referencedColumns: ["id"]
          },
        ]
      }
      shoot_day_client_needs: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          item: string
          note: string | null
          payer: string
          qty: number
          shoot_day_id: string
          status: string
          unit_price_ugx: number
          updated_at: string
          visible_to_client: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          item: string
          note?: string | null
          payer?: string
          qty?: number
          shoot_day_id: string
          status?: string
          unit_price_ugx?: number
          updated_at?: string
          visible_to_client?: boolean
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          item?: string
          note?: string | null
          payer?: string
          qty?: number
          shoot_day_id?: string
          status?: string
          unit_price_ugx?: number
          updated_at?: string
          visible_to_client?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "shoot_day_client_needs_shoot_day_id_fkey"
            columns: ["shoot_day_id"]
            isOneToOne: false
            referencedRelation: "shoot_days"
            referencedColumns: ["id"]
          },
        ]
      }
      shoot_day_equipment: {
        Row: {
          back_at: string | null
          back_by: string | null
          back_note: string | null
          created_at: string
          equipment_id: string
          id: string
          note: string | null
          out_at: string | null
          out_by: string | null
          qty: number
          shoot_day_id: string
        }
        ComputedFields: never
        Insert: {
          back_at?: string | null
          back_by?: string | null
          back_note?: string | null
          created_at?: string
          equipment_id: string
          id?: string
          note?: string | null
          out_at?: string | null
          out_by?: string | null
          qty?: number
          shoot_day_id: string
        }
        Update: {
          back_at?: string | null
          back_by?: string | null
          back_note?: string | null
          created_at?: string
          equipment_id?: string
          id?: string
          note?: string | null
          out_at?: string | null
          out_by?: string | null
          qty?: number
          shoot_day_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shoot_day_equipment_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "equipment"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shoot_day_equipment_shoot_day_id_fkey"
            columns: ["shoot_day_id"]
            isOneToOne: false
            referencedRelation: "shoot_days"
            referencedColumns: ["id"]
          },
        ]
      }
      shoot_day_items: {
        Row: {
          content_id: string
          created_at: string
          footage_where: string | null
          id: string
          outcome: string
          outcome_at: string | null
          outcome_by: string | null
          outcome_note: string | null
          shoot_day_id: string
        }
        ComputedFields: never
        Insert: {
          content_id: string
          created_at?: string
          footage_where?: string | null
          id?: string
          outcome?: string
          outcome_at?: string | null
          outcome_by?: string | null
          outcome_note?: string | null
          shoot_day_id: string
        }
        Update: {
          content_id?: string
          created_at?: string
          footage_where?: string | null
          id?: string
          outcome?: string
          outcome_at?: string | null
          outcome_by?: string | null
          outcome_note?: string | null
          shoot_day_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shoot_day_items_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: true
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shoot_day_items_shoot_day_id_fkey"
            columns: ["shoot_day_id"]
            isOneToOne: false
            referencedRelation: "shoot_days"
            referencedColumns: ["id"]
          },
        ]
      }
      shoot_days: {
        Row: {
          brief_sent_at: string | null
          brief_sent_by: string | null
          budget_note: string | null
          budget_ugx: number
          call_time: string | null
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          created_by: string | null
          id: string
          location: string | null
          notes: string | null
          project_id: string | null
          resident_id: string | null
          shoot_date: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brief_sent_at?: string | null
          brief_sent_by?: string | null
          budget_note?: string | null
          budget_ugx?: number
          call_time?: string | null
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          location?: string | null
          notes?: string | null
          project_id?: string | null
          resident_id?: string | null
          shoot_date?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          brief_sent_at?: string | null
          brief_sent_by?: string | null
          budget_note?: string | null
          budget_ugx?: number
          call_time?: string | null
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          location?: string | null
          notes?: string | null
          project_id?: string | null
          resident_id?: string | null
          shoot_date?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shoot_days_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shoot_days_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
        ]
      }
      shoot_ratings: {
        Row: {
          comment: string | null
          created_at: string
          crew: number | null
          id: string
          overall: number
          rated_by: string
          resident_id: string
          shoot_day_id: string
          timekeeping: number | null
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          crew?: number | null
          id?: string
          overall: number
          rated_by?: string
          resident_id: string
          shoot_day_id: string
          timekeeping?: number | null
        }
        Update: {
          comment?: string | null
          created_at?: string
          crew?: number | null
          id?: string
          overall?: number
          rated_by?: string
          resident_id?: string
          shoot_day_id?: string
          timekeeping?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "shoot_ratings_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shoot_ratings_shoot_day_id_fkey"
            columns: ["shoot_day_id"]
            isOneToOne: true
            referencedRelation: "shoot_days"
            referencedColumns: ["id"]
          },
        ]
      }
      shoot_spend: {
        Row: {
          amount_ugx: number
          attachment_path: string | null
          cashbook_entry_id: string | null
          category: string
          created_at: string
          id: string
          note: string | null
          payer: string
          resident_id: string | null
          shoot_day_id: string
          spent_by: string | null
          spent_on: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_ugx: number
          attachment_path?: string | null
          cashbook_entry_id?: string | null
          category?: string
          created_at?: string
          id?: string
          note?: string | null
          payer?: string
          resident_id?: string | null
          shoot_day_id: string
          spent_by?: string | null
          spent_on?: string
          updated_at?: string
        }
        Update: {
          amount_ugx?: number
          attachment_path?: string | null
          cashbook_entry_id?: string | null
          category?: string
          created_at?: string
          id?: string
          note?: string | null
          payer?: string
          resident_id?: string | null
          shoot_day_id?: string
          spent_by?: string | null
          spent_on?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shoot_spend_cashbook_entry_id_fkey"
            columns: ["cashbook_entry_id"]
            isOneToOne: false
            referencedRelation: "cashbook_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shoot_spend_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shoot_spend_shoot_day_id_fkey"
            columns: ["shoot_day_id"]
            isOneToOne: false
            referencedRelation: "shoot_days"
            referencedColumns: ["id"]
          },
        ]
      }
      site_logos: {
        Row: {
          bucket: string
          created_at: string
          id: string
          image_path: string
          link_url: string | null
          name: string
          sort_order: number
          visible: boolean
        }
        ComputedFields: never
        Insert: {
          bucket?: string
          created_at?: string
          id?: string
          image_path: string
          link_url?: string | null
          name: string
          sort_order?: number
          visible?: boolean
        }
        Update: {
          bucket?: string
          created_at?: string
          id?: string
          image_path?: string
          link_url?: string | null
          name?: string
          sort_order?: number
          visible?: boolean
        }
        Relationships: []
      }
      sop_reads: {
        Row: {
          id: string
          read_at: string
          sop_id: string
          user_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          read_at?: string
          sop_id: string
          user_id: string
          version: number
        }
        Update: {
          id?: string
          read_at?: string
          sop_id?: string
          user_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "sop_reads_sop_id_fkey"
            columns: ["sop_id"]
            isOneToOne: false
            referencedRelation: "sops"
            referencedColumns: ["id"]
          },
        ]
      }
      sop_versions: {
        Row: {
          change_note: string | null
          created_at: string
          edited_by: string | null
          id: string
          owner_role: string | null
          sections: NonNullable<Json>
          sop_id: string
          summary: string | null
          title: string
          version: number
        }
        ComputedFields: never
        Insert: {
          change_note?: string | null
          created_at?: string
          edited_by?: string | null
          id?: string
          owner_role?: string | null
          sections: NonNullable<Json>
          sop_id: string
          summary?: string | null
          title: string
          version: number
        }
        Update: {
          change_note?: string | null
          created_at?: string
          edited_by?: string | null
          id?: string
          owner_role?: string | null
          sections?: NonNullable<Json>
          sop_id?: string
          summary?: string | null
          title?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "sop_versions_sop_id_fkey"
            columns: ["sop_id"]
            isOneToOne: false
            referencedRelation: "sops"
            referencedColumns: ["id"]
          },
        ]
      }
      sops: {
        Row: {
          created_at: string
          department: string
          id: string
          owner_role: string | null
          published_at: string | null
          sections: NonNullable<Json>
          sort: number
          status: string
          summary: string | null
          title: string
          updated_at: string
          updated_by: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          department: string
          id?: string
          owner_role?: string | null
          published_at?: string | null
          sections?: NonNullable<Json>
          sort?: number
          status?: string
          summary?: string | null
          title: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          created_at?: string
          department?: string
          id?: string
          owner_role?: string | null
          published_at?: string | null
          sections?: NonNullable<Json>
          sort?: number
          status?: string
          summary?: string | null
          title?: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: []
      }
      staff_documents: {
        Row: {
          created_at: string
          file_name: string | null
          file_path: string
          id: string
          kind: string
          uploaded_by: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name?: string | null
          file_path: string
          id?: string
          kind: string
          uploaded_by?: string
          user_id: string
        }
        Update: {
          created_at?: string
          file_name?: string | null
          file_path?: string
          id?: string
          kind?: string
          uploaded_by?: string
          user_id?: string
        }
        Relationships: []
      }
      staff_employment: {
        Row: {
          contract_end: string | null
          contract_type: string | null
          created_at: string
          department: string | null
          notice_days: number | null
          probation_end: string | null
          reports_to: string | null
          start_date: string | null
          updated_at: string
          updated_by: string | null
          user_id: string
          work_location: string | null
        }
        ComputedFields: never
        Insert: {
          contract_end?: string | null
          contract_type?: string | null
          created_at?: string
          department?: string | null
          notice_days?: number | null
          probation_end?: string | null
          reports_to?: string | null
          start_date?: string | null
          updated_at?: string
          updated_by?: string | null
          user_id: string
          work_location?: string | null
        }
        Update: {
          contract_end?: string | null
          contract_type?: string | null
          created_at?: string
          department?: string | null
          notice_days?: number | null
          probation_end?: string | null
          reports_to?: string | null
          start_date?: string | null
          updated_at?: string
          updated_by?: string | null
          user_id?: string
          work_location?: string | null
        }
        Relationships: []
      }
      staff_notes: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          kind: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string
          body: string
          created_at?: string
          id?: string
          kind?: string
          user_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          kind?: string
          user_id?: string
        }
        Relationships: []
      }
      staff_pay: {
        Row: {
          base_salary_ugx: number
          created_at: string
          department: string | null
          head_bonus_ugx: number
          is_head: boolean
          kpi_weights: Json | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          base_salary_ugx?: number
          created_at?: string
          department?: string | null
          head_bonus_ugx?: number
          is_head?: boolean
          kpi_weights?: Json | null
          updated_at?: string
          user_id: string
        }
        Update: {
          base_salary_ugx?: number
          created_at?: string
          department?: string | null
          head_bonus_ugx?: number
          is_head?: boolean
          kpi_weights?: Json | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      staff_private: {
        Row: {
          account_name: string | null
          account_no: string | null
          bank_branch: string | null
          bank_name: string | null
          blood_group: string | null
          created_at: string
          health_notes: string | null
          kin_address: string | null
          kin_name: string | null
          kin_phone: string | null
          kin_relation: string | null
          momo_network: string | null
          momo_number: string | null
          nin: string | null
          nssf_no: string | null
          pass_no: string | null
          passport_country: string | null
          passport_expiry: string | null
          passport_no: string | null
          permit_class: string | null
          permit_expiry: string | null
          permit_no: string | null
          tin: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_name?: string | null
          account_no?: string | null
          bank_branch?: string | null
          bank_name?: string | null
          blood_group?: string | null
          created_at?: string
          health_notes?: string | null
          kin_address?: string | null
          kin_name?: string | null
          kin_phone?: string | null
          kin_relation?: string | null
          momo_network?: string | null
          momo_number?: string | null
          nin?: string | null
          nssf_no?: string | null
          pass_no?: string | null
          passport_country?: string | null
          passport_expiry?: string | null
          passport_no?: string | null
          permit_class?: string | null
          permit_expiry?: string | null
          permit_no?: string | null
          tin?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          account_name?: string | null
          account_no?: string | null
          bank_branch?: string | null
          bank_name?: string | null
          blood_group?: string | null
          created_at?: string
          health_notes?: string | null
          kin_address?: string | null
          kin_name?: string | null
          kin_phone?: string | null
          kin_relation?: string | null
          momo_network?: string | null
          momo_number?: string | null
          nin?: string | null
          nssf_no?: string | null
          pass_no?: string | null
          passport_country?: string | null
          passport_expiry?: string | null
          passport_no?: string | null
          permit_class?: string | null
          permit_expiry?: string | null
          permit_no?: string | null
          tin?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      staff_profiles: {
        Row: {
          address_line: string | null
          created_at: string
          date_of_birth: string | null
          district: string | null
          emergency_name: string | null
          emergency_phone: string | null
          emergency_relation: string | null
          gender: string | null
          institution: string | null
          languages: string | null
          legal_name: string | null
          marital_status: string | null
          nationality: string | null
          personal_email: string | null
          phone_alt: string | null
          preferred_name: string | null
          qualification: string | null
          qualification_year: number | null
          skills: string | null
          sub_county: string | null
          updated_at: string
          user_id: string
          village: string | null
        }
        ComputedFields: never
        Insert: {
          address_line?: string | null
          created_at?: string
          date_of_birth?: string | null
          district?: string | null
          emergency_name?: string | null
          emergency_phone?: string | null
          emergency_relation?: string | null
          gender?: string | null
          institution?: string | null
          languages?: string | null
          legal_name?: string | null
          marital_status?: string | null
          nationality?: string | null
          personal_email?: string | null
          phone_alt?: string | null
          preferred_name?: string | null
          qualification?: string | null
          qualification_year?: number | null
          skills?: string | null
          sub_county?: string | null
          updated_at?: string
          user_id: string
          village?: string | null
        }
        Update: {
          address_line?: string | null
          created_at?: string
          date_of_birth?: string | null
          district?: string | null
          emergency_name?: string | null
          emergency_phone?: string | null
          emergency_relation?: string | null
          gender?: string | null
          institution?: string | null
          languages?: string | null
          legal_name?: string | null
          marital_status?: string | null
          nationality?: string | null
          personal_email?: string | null
          phone_alt?: string | null
          preferred_name?: string | null
          qualification?: string | null
          qualification_year?: number | null
          skills?: string | null
          sub_county?: string | null
          updated_at?: string
          user_id?: string
          village?: string | null
        }
        Relationships: []
      }
      strategy_map_versions: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string | null
          edges: NonNullable<Json>
          id: string
          map_id: string | null
          nodes: NonNullable<Json>
          notes: string | null
          resident_id: string
          review_note: string | null
          review_state: string
          submitted_at: string | null
          submitted_by: string | null
          title: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          edges?: NonNullable<Json>
          id?: string
          map_id?: string | null
          nodes?: NonNullable<Json>
          notes?: string | null
          resident_id: string
          review_note?: string | null
          review_state?: string
          submitted_at?: string | null
          submitted_by?: string | null
          title?: string
          updated_at?: string
          version?: number
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          edges?: NonNullable<Json>
          id?: string
          map_id?: string | null
          nodes?: NonNullable<Json>
          notes?: string | null
          resident_id?: string
          review_note?: string | null
          review_state?: string
          submitted_at?: string | null
          submitted_by?: string | null
          title?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "strategy_map_versions_map_id_fkey"
            columns: ["map_id"]
            isOneToOne: false
            referencedRelation: "strategy_maps"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "strategy_map_versions_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
        ]
      }
      strategy_maps: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string | null
          edges: NonNullable<Json>
          id: string
          nodes: NonNullable<Json>
          notes: string | null
          resident_id: string
          review_note: string | null
          review_state: string
          submitted_at: string | null
          submitted_by: string | null
          title: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          edges?: NonNullable<Json>
          id?: string
          nodes?: NonNullable<Json>
          notes?: string | null
          resident_id: string
          review_note?: string | null
          review_state?: string
          submitted_at?: string | null
          submitted_by?: string | null
          title?: string
          updated_at?: string
          version?: number
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          edges?: NonNullable<Json>
          id?: string
          nodes?: NonNullable<Json>
          notes?: string | null
          resident_id?: string
          review_note?: string | null
          review_state?: string
          submitted_at?: string | null
          submitted_by?: string | null
          title?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "strategy_maps_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
        ]
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      talent: {
        Row: {
          active: boolean
          category: string | null
          created_at: string
          created_by: string | null
          day_rate_ugx: number
          email: string | null
          followers_total: number
          handles: NonNullable<Json>
          id: string
          kind: string
          name: string
          notes: string | null
          phone: string | null
          photo_path: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category?: string | null
          created_at?: string
          created_by?: string | null
          day_rate_ugx?: number
          email?: string | null
          followers_total?: number
          handles?: NonNullable<Json>
          id?: string
          kind?: string
          name: string
          notes?: string | null
          phone?: string | null
          photo_path?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          category?: string | null
          created_at?: string
          created_by?: string | null
          day_rate_ugx?: number
          email?: string | null
          followers_total?: number
          handles?: NonNullable<Json>
          id?: string
          kind?: string
          name?: string
          notes?: string | null
          phone?: string | null
          photo_path?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      talent_bookings: {
        Row: {
          booked_on: string
          brief: string | null
          campaign_id: string | null
          created_at: string
          created_by: string | null
          fee_ugx: number
          id: string
          paid_at: string | null
          resident_id: string | null
          shoot_day_id: string | null
          status: string
          talent_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          booked_on?: string
          brief?: string | null
          campaign_id?: string | null
          created_at?: string
          created_by?: string | null
          fee_ugx?: number
          id?: string
          paid_at?: string | null
          resident_id?: string | null
          shoot_day_id?: string | null
          status?: string
          talent_id: string
          updated_at?: string
        }
        Update: {
          booked_on?: string
          brief?: string | null
          campaign_id?: string | null
          created_at?: string
          created_by?: string | null
          fee_ugx?: number
          id?: string
          paid_at?: string | null
          resident_id?: string | null
          shoot_day_id?: string | null
          status?: string
          talent_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "talent_bookings_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_bookings_resident_id_fkey"
            columns: ["resident_id"]
            isOneToOne: false
            referencedRelation: "residents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_bookings_shoot_day_id_fkey"
            columns: ["shoot_day_id"]
            isOneToOne: false
            referencedRelation: "shoot_days"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_bookings_talent_id_fkey"
            columns: ["talent_id"]
            isOneToOne: false
            referencedRelation: "talent"
            referencedColumns: ["id"]
          },
        ]
      }
      talent_contracts: {
        Row: {
          created_at: string
          created_by: string | null
          ends_on: string | null
          file_path: string | null
          id: string
          starts_on: string | null
          status: string
          talent_id: string
          territory: string | null
          title: string
          updated_at: string
          usage_terms: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          ends_on?: string | null
          file_path?: string | null
          id?: string
          starts_on?: string | null
          status?: string
          talent_id: string
          territory?: string | null
          title: string
          updated_at?: string
          usage_terms?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          ends_on?: string | null
          file_path?: string | null
          id?: string
          starts_on?: string | null
          status?: string
          talent_id?: string
          territory?: string | null
          title?: string
          updated_at?: string
          usage_terms?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "talent_contracts_talent_id_fkey"
            columns: ["talent_id"]
            isOneToOne: false
            referencedRelation: "talent"
            referencedColumns: ["id"]
          },
        ]
      }
      talent_users: {
        Row: {
          created_at: string
          email: string
          id: string
          invited_by: string | null
          talent_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          invited_by?: string | null
          talent_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          invited_by?: string | null
          talent_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "talent_users_talent_id_fkey"
            columns: ["talent_id"]
            isOneToOne: false
            referencedRelation: "talent"
            referencedColumns: ["id"]
          },
        ]
      }
      team_members: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          created_by: string | null
          display_name: string | null
          email: string
          id: string
          nav_density: string | null
          phone: string | null
          theme: string
          theme_set_at: string | null
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          created_by?: string | null
          display_name?: string | null
          email: string
          id?: string
          nav_density?: string | null
          phone?: string | null
          theme?: string
          theme_set_at?: string | null
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          created_by?: string | null
          display_name?: string | null
          email?: string
          id?: string
          nav_density?: string | null
          phone?: string | null
          theme?: string
          theme_set_at?: string | null
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ticket_tiers: {
        Row: {
          capacity: number
          created_at: string
          event_id: string
          id: string
          name: string
          price_ugx: number
          sales_end_at: string | null
          sales_start_at: string | null
          sort: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          capacity: number
          created_at?: string
          event_id: string
          id?: string
          name: string
          price_ugx: number
          sales_end_at?: string | null
          sales_start_at?: string | null
          sort?: number
          updated_at?: string
        }
        Update: {
          capacity?: number
          created_at?: string
          event_id?: string
          id?: string
          name?: string
          price_ugx?: number
          sales_end_at?: string | null
          sales_start_at?: string | null
          sort?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ticket_tiers_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      tickets: {
        Row: {
          created_at: string
          emailed_at: string | null
          holder_name: string | null
          id: string
          order_id: string
          pdf_url: string | null
          qr_token: string
          status: string
          tier_id: string
          updated_at: string
          used_at: string | null
          used_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emailed_at?: string | null
          holder_name?: string | null
          id?: string
          order_id: string
          pdf_url?: string | null
          qr_token?: string
          status?: string
          tier_id: string
          updated_at?: string
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          created_at?: string
          emailed_at?: string | null
          holder_name?: string | null
          id?: string
          order_id?: string
          pdf_url?: string | null
          qr_token?: string
          status?: string
          tier_id?: string
          updated_at?: string
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tickets_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_tier_id_fkey"
            columns: ["tier_id"]
            isOneToOne: false
            referencedRelation: "ticket_tiers"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          amount_ugx: number
          category: string
          created_at: string
          direction: string
          id: string
          invoice_id: string | null
          invoice_no: string | null
          invoice_path: string | null
          method: string | null
          method_reference: string | null
          note: string | null
          paid_at: string
          paid_by: string | null
          payee_kind: string
          payee_name: string
          payee_user_id: string | null
          released_by_2: string | null
          reverses_txn_id: string | null
          source_id: string | null
          source_kind: string
          txn_ref: string
          wallet_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_ugx: number
          category?: string
          created_at?: string
          direction?: string
          id?: string
          invoice_id?: string | null
          invoice_no?: string | null
          invoice_path?: string | null
          method?: string | null
          method_reference?: string | null
          note?: string | null
          paid_at?: string
          paid_by?: string | null
          payee_kind?: string
          payee_name: string
          payee_user_id?: string | null
          released_by_2?: string | null
          reverses_txn_id?: string | null
          source_id?: string | null
          source_kind: string
          txn_ref: string
          wallet_id?: string | null
        }
        Update: {
          amount_ugx?: number
          category?: string
          created_at?: string
          direction?: string
          id?: string
          invoice_id?: string | null
          invoice_no?: string | null
          invoice_path?: string | null
          method?: string | null
          method_reference?: string | null
          note?: string | null
          paid_at?: string
          paid_by?: string | null
          payee_kind?: string
          payee_name?: string
          payee_user_id?: string | null
          released_by_2?: string | null
          reverses_txn_id?: string | null
          source_id?: string | null
          source_kind?: string
          txn_ref?: string
          wallet_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transactions_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_reverses_txn_id_fkey"
            columns: ["reverses_txn_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_wallet_id_fkey"
            columns: ["wallet_id"]
            isOneToOne: false
            referencedRelation: "wallets"
            referencedColumns: ["id"]
          },
        ]
      }
      txn_counters: {
        Row: {
          n: number
          period: string
        }
        ComputedFields: never
        Insert: {
          n?: number
          period: string
        }
        Update: {
          n?: number
          period?: string
        }
        Relationships: []
      }
      user_presence: {
        Row: {
          created_at: string
          current_path: string | null
          last_seen_at: string
          session_started_at: string
          updated_at: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_path?: string | null
          last_seen_at?: string
          session_started_at?: string
          updated_at?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          current_path?: string | null
          last_seen_at?: string
          session_started_at?: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      wallets: {
        Row: {
          account_number: string | null
          active: boolean
          color: string
          created_at: string
          id: string
          is_production_fund: boolean
          kind: string
          name: string
          opening_balance_ugx: number
          opening_date: string
          sort: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_number?: string | null
          active?: boolean
          color?: string
          created_at?: string
          id?: string
          is_production_fund?: boolean
          kind?: string
          name: string
          opening_balance_ugx?: number
          opening_date?: string
          sort?: number
          updated_at?: string
        }
        Update: {
          account_number?: string | null
          active?: boolean
          color?: string
          created_at?: string
          id?: string
          is_production_fund?: boolean
          kind?: string
          name?: string
          opening_balance_ugx?: number
          opening_date?: string
          sort?: number
          updated_at?: string
        }
        Relationships: []
      }
      weekly_reports: {
        Row: {
          body: string | null
          created_at: string
          created_by: string | null
          id: string
          metrics: NonNullable<Json>
          published: boolean
          updated_at: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          metrics?: NonNullable<Json>
          published?: boolean
          updated_at?: string
          week_start: string
        }
        Update: {
          body?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          metrics?: NonNullable<Json>
          published?: boolean
          updated_at?: string
          week_start?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_resident_invite: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      accept_resident_portal_invite: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      activate_resident: { Args: { _resident_id: string }; Returns: string }
      active_staff_ids: {
        Args: Record<PropertyKey, never>
        Returns: {
          name: string
          uid: string
        }[]
      }
      add_spontaneous_idea: {
        Args: {
          _day_id: string
          _editor?: string
          _link?: string
          _notes?: string
          _title: string
          _type: string
        }
        Returns: string
      }
      add_to_shoot_day: {
        Args: { _content_id: string; _day_id: string }
        Returns: undefined
      }
      admin_override_client_approval: {
        Args: { _id: string; _note?: string }
        Returns: undefined
      }
      admin_search_orders:
        | {
            Args: { _event_id?: string; _limit?: number; _q: string }
            Returns: {
              amount_ugx: number
              buyer_email: string
              buyer_name: string
              buyer_phone: string
              created_at: string
              event_id: string
              event_title: string
              order_id: string
              payment_method: string
              similarity: number
              status: string
              ticket_count: number
            }[]
          }
        | {
            Args: {
              _event_id?: string
              _include_trashed?: boolean
              _limit?: number
              _q: string
            }
            Returns: {
              amount_ugx: number
              buyer_email: string
              buyer_name: string
              buyer_phone: string
              created_at: string
              deleted_at: string
              event_id: string
              event_title: string
              order_id: string
              payment_method: string
              similarity: number
              status: string
              ticket_count: number
            }[]
          }
      approval_instance_visible: {
        Args: { _instance_id: string; _user_id?: string }
        Returns: boolean
      }
      approve_cash_request: { Args: { _id: string }; Returns: string }
      approve_contract: { Args: { _id: string }; Returns: undefined }
      approve_onboarding_step: {
        Args: { _step_id: string }
        Returns: undefined
      }
      approve_payment_run: {
        Args: { _line_ids?: string[]; _run_id: string }
        Returns: undefined
      }
      archive_resident: {
        Args: { _archive: boolean; _id: string }
        Returns: undefined
      }
      availability_conflicts: {
        Args: {
          _from_time?: string
          _on_date: string
          _resident_id: string
          _to_time?: string
          _user_ids: string[]
        }
        Returns: {
          all_day: boolean
          block_id: string
          end_time: string
          owner_kind: string
          owner_user_id: string
          resident_id: string
          start_time: string
          strictness: string
          title: string
        }[]
      }
      block_occurs_on: {
        Args: {
          b: Omit<
            Database["public"]["Tables"]["availability_blocks"]["Row"],
            Database["public"]["Tables"]["availability_blocks"]["ComputedFields"]
          >
          d: string
        }
        Returns: boolean
      }
      build_payment_run: { Args: { _month?: string }; Returns: string }
      calendar_slot_occurs_on: {
        Args: {
          b: Omit<
            Database["public"]["Tables"]["calendar_busy_slots"]["Row"],
            Database["public"]["Tables"]["calendar_busy_slots"]["ComputedFields"]
          >
          d: string
        }
        Returns: boolean
      }
      can_access_leadership_task: {
        Args: { _task_id: string; _user_id?: string }
        Returns: boolean
      }
      can_act_approval_task: {
        Args: {
          _task: Omit<
            Database["public"]["Tables"]["approval_tasks"]["Row"],
            Database["public"]["Tables"]["approval_tasks"]["ComputedFields"]
          >
          _user_id?: string
        }
        Returns: boolean
      }
      can_add_content_video: { Args: { _item: string }; Returns: boolean }
      can_approve_strategy: { Args: { _uid: string }; Returns: boolean }
      can_assign_leadership_work: {
        Args: { _user_id?: string }
        Returns: boolean
      }
      can_change_team: {
        Args: { _content: string; _uid: string }
        Returns: boolean
      }
      can_edit_content: { Args: { _user_id: string }; Returns: boolean }
      can_fix_posts: { Args: Record<PropertyKey, never>; Returns: boolean }
      can_fund_client: {
        Args: { _resident_id: string; _user_id: string }
        Returns: boolean
      }
      can_request_production_fund: { Args: { _u: string }; Returns: boolean }
      can_run_onboarding: { Args: { _user_id: string }; Returns: boolean }
      can_see_content_video: { Args: { _item: string }; Returns: boolean }
      can_see_finance: { Args: { _user_id: string }; Returns: boolean }
      can_touch_account: { Args: { _account_id: string }; Returns: boolean }
      can_touch_resident_accounts: {
        Args: { _resident_id: string }
        Returns: boolean
      }
      can_view_content: { Args: { _user_id: string }; Returns: boolean }
      can_view_people: { Args: { _u: string }; Returns: boolean }
      cancel_post: {
        Args: { _id: string; _reason: string }
        Returns: undefined
      }
      cash_delete_set: {
        Args: { _ids: string[] }
        Returns: {
          amount_ugx: number
          asked: boolean
          blocked: string
          direction: string
          doc_number: string
          entry_date: string
          id: string
          invoice_id: string
          wallet_id: string
          who: string
        }[]
      }
      chat_people: {
        Args: Record<PropertyKey, never>
        Returns: {
          display_name: string
          person_kind: string
          subtitle: string
          user_id: string
        }[]
      }
      check_payment_pin: {
        Args: { _pin: string; _user_id: string }
        Returns: boolean
      }
      client_month_metrics: {
        Args: { _month: string; _resident: string }
        Returns: Json
      }
      client_pay_overview: {
        Args: Record<PropertyKey, never>
        Returns: {
          computed_ugx: number
          kind: string
          resident_id: string
          resident_name: string
          retainer_ugx: number
          share_amount_ugx: number
          share_percent: number
          user_id: string
        }[]
      }
      client_pot_balance: { Args: { _resident_id: string }; Returns: number }
      client_review_content: {
        Args: {
          _caption: string
          _collab_ok: boolean
          _decision: string
          _id: string
          _note: string
          _rejected_tags: string[]
        }
        Returns: undefined
      }
      client_suggest_idea: {
        Args: {
          _description: string
          _month: string
          _ref: string
          _title: string
        }
        Returns: string
      }
      clock_in: {
        Args: { _lat?: number; _lng?: number; _note?: string }
        Returns: {
          clock_in_at: string | null
          clock_out_at: string | null
          created_at: string
          day: string
          excuse_reason: string | null
          excused_by: string | null
          id: string
          lat: number | null
          late_minutes: number
          lng: number | null
          note: string | null
          status: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "attendance_records"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      clock_out: {
        Args: Record<PropertyKey, never>
        Returns: {
          clock_in_at: string | null
          clock_out_at: string | null
          created_at: string
          day: string
          excuse_reason: string | null
          excused_by: string | null
          id: string
          lat: number | null
          late_minutes: number
          lng: number | null
          note: string | null
          status: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "attendance_records"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      complete_personal_todo: {
        Args: { _id: string }
        Returns: {
          created_at: string
          done_at: string | null
          due_date: string | null
          due_time: string | null
          id: string
          note: string | null
          owner_user_id: string
          remind_minutes: number | null
          repeat: string
          repeat_dom: number | null
          snoozed_until: string | null
          source_ref: string | null
          timezone: string
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "personal_todos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      confirm_shoot_day: { Args: { _day_id: string }; Returns: undefined }
      content_approvals_enabled: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      content_handler: { Args: { _resident: string }; Returns: string }
      content_video_item: { Args: { _path: string }; Returns: string }
      contract_cashbook: {
        Args: { _contract_id: string }
        Returns: {
          amount_ugx: number
          attachment_path: string
          direction: string
          entry_date: string
          id: string
          invoice_number: string
          note: string
          reference: string
          wallet_name: string
        }[]
      }
      contract_effective_status: {
        Args: {
          _c: Omit<
            Database["public"]["Tables"]["resident_contracts"]["Row"],
            Database["public"]["Tables"]["resident_contracts"]["ComputedFields"]
          >
        }
        Returns: string
      }
      contract_finance_summary: {
        Args: { _resident_id?: string }
        Returns: {
          contract_id: string
          ends_on: string
          invoiced_ugx: number
          monthly_retainer_ugx: number
          months: number
          outstanding_ugx: number
          paid_ugx: number
          renewal_due_on: string
          resident_id: string
          starts_on: string
          status: string
          title: string
          value_ugx: number
        }[]
      }
      contract_money: {
        Args: { _contract_id: string }
        Returns: {
          invoiced_ugx: number
          outstanding_ugx: number
          paid_ugx: number
          value_ugx: number
        }[]
      }
      contract_months: { Args: { _e: string; _s: string }; Returns: number }
      create_leadership_task: {
        Args: {
          _assignee_ids: string[]
          _due_at: string
          _entity_id?: string
          _entity_type?: string
          _instruction: string
          _priority: string
          _private_notes: string
          _require_file_or_link?: boolean
          _require_signoff?: boolean
          _require_written_update?: boolean
          _resident_id?: string
          _task_type: string
          _title: string
          _work_path?: string
        }
        Returns: string
      }
      decide_approval_task: {
        Args: {
          _decision: string
          _evidence_url?: string
          _note?: string
          _task_id: string
        }
        Returns: undefined
      }
      decide_leadership_task: {
        Args: { _decision: string; _feedback?: string; _task_id: string }
        Returns: undefined
      }
      decide_production_estimate: {
        Args: { _approve: boolean; _id: string; _limit: number; _note: string }
        Returns: undefined
      }
      decline_cash_request: {
        Args: { _id: string; _reason: string }
        Returns: undefined
      }
      decline_production_request: {
        Args: { _id: string; _reason: string }
        Returns: undefined
      }
      delete_cash_entries: {
        Args: { _ids: string[]; _reason: string }
        Returns: string
      }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      delete_resident: { Args: { _id: string }; Returns: undefined }
      document_letterhead: { Args: Record<PropertyKey, never>; Returns: Json }
      due_content_videos: {
        Args: { _now?: string }
        Returns: {
          id: string
          path: string
        }[]
      }
      due_words: { Args: { _at: string }; Returns: string }
      email_queue_dispatch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      excuse_attendance: {
        Args: { _day: string; _reason: string; _user: string }
        Returns: undefined
      }
      finance_friday_reminder: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      finance_lookup: {
        Args: { _limit?: number; _q: string }
        Returns: {
          amount_ugx: number
          category: string
          direction: string
          id: string
          invoice_no: string
          method: string
          method_reference: string
          paid_at: string
          payee_kind: string
          payee_name: string
          reverses_txn_id: string
          source_id: string
          source_kind: string
          txn_ref: string
        }[]
      }
      finance_month_summary: {
        Args: { _month: string }
        Returns: {
          category: string
          money_in: number
          money_out: number
        }[]
      }
      finish_shoot_day: { Args: { _day_id: string }; Returns: undefined }
      founder_fix_post: {
        Args: { _id: string; _stage?: string; _title?: string; _type?: string }
        Returns: undefined
      }
      get_order_summary: {
        Args: { _ref: string }
        Returns: {
          amount_ugx: number
          buyer_email: string
          event_slug: string
          event_title: string
          order_id: string
          status: string
          ticket_count: number
        }[]
      }
      get_ticket_by_token: {
        Args: { _token: string }
        Returns: {
          event_slug: string
          event_starts_at: string
          event_title: string
          event_venue: string
          holder_name: string
          qr_token: string
          status: string
          ticket_id: string
          tier_name: string
        }[]
      }
      has_any_role: {
        Args: {
          _roles: Database["public"]["Enums"]["app_role"][]
          _user_id: string
        }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      hold_payment_line: { Args: { _line_id: string }; Returns: undefined }
      invoice_receipts: {
        Args: { _invoice: string }
        Returns: {
          account_kind: string
          account_name: string
          amount_ugx: number
          doc_number: string
          entry_date: string
          entry_id: string
          reference: string
          tid: string
        }[]
      }
      is_chat_participant: {
        Args: { _thread_id: string; _user_id: string }
        Returns: boolean
      }
      is_client_role: {
        Args: { _r: Database["public"]["Enums"]["app_role"] }
        Returns: boolean
      }
      is_content_crew: {
        Args: { _content_id: string; _user_id: string }
        Returns: boolean
      }
      is_founder: { Args: { _user_id: string }; Returns: boolean }
      is_hr_level: { Args: { _u: string }; Returns: boolean }
      is_kpi_manager: { Args: { _user_id: string }; Returns: boolean }
      is_leadership: { Args: { _user_id: string }; Returns: boolean }
      is_md: { Args: { _user_id: string }; Returns: boolean }
      is_my_resident: { Args: { _resident: string }; Returns: boolean }
      is_public_client_logo: { Args: { _path: string }; Returns: boolean }
      is_resident_contact: {
        Args: { _resident_id: string; _user_id: string }
        Returns: boolean
      }
      is_resident_handler: {
        Args: { _resident_id: string; _user_id: string }
        Returns: boolean
      }
      is_shoot_crew: {
        Args: { _day_id: string; _user_id: string }
        Returns: boolean
      }
      is_staff: { Args: { _user_id?: string }; Returns: boolean }
      is_strategy_team: { Args: { _uid: string }; Returns: boolean }
      is_system_admin: { Args: { _user_id?: string }; Returns: boolean }
      is_talent_manager: { Args: { _user_id: string }; Returns: boolean }
      link_cashbook_entry: {
        Args: { _contract_id: string; _entry_id: string; _invoice_id: string }
        Returns: undefined
      }
      list_public_projects: {
        Args: Record<PropertyKey, never>
        Returns: {
          aspect_ratio: string
          client: string
          cover_url: string
          description: string
          display_order: number
          external_url: string
          gallery_urls: string[]
          id: string
          tag: string
          title: string
          year: string
          youtube_url: string
        }[]
      }
      list_public_residents: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          display_order: number
          id: string
          name: string
          since: string
          status: string
          territory: string
          visible: boolean
        }[]
      }
      log_cashbook_entry: {
        Args: {
          _amount: number
          _attachment_path?: string
          _category: string
          _counterparty_kind?: string
          _counterparty_name: string
          _direction: string
          _entry_date: string
          _event_id?: string
          _note?: string
          _project_id?: string
          _reference?: string
          _resident_id?: string
          _wallet_id: string
        }
        Returns: string
      }
      mark_invoice_emailed: {
        Args: { _invoice: string; _to: string }
        Returns: undefined
      }
      money_diff: { Args: { _n: Json; _o: Json; _show: Json }; Returns: string }
      money_words: { Args: { _v: number }; Returns: string }
      move_shoot_day_item: {
        Args: { _content_id: string; _to_day_id?: string }
        Returns: string
      }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      my_client_ideas: {
        Args: Record<PropertyKey, never>
        Returns: {
          client_idea_month: string
          created_at: string
          declined_note: string
          id: string
          link: string
          notes: string
          stage: string
          title: string
        }[]
      }
      my_pending_account_weeks: {
        Args: Record<PropertyKey, never>
        Returns: {
          account_id: string
          handle: string
          platform: string
          resident_id: string
          resident_name: string
          week_start: string
        }[]
      }
      my_resident_id: { Args: { _user_id?: string }; Returns: string }
      my_retainer_shares: {
        Args: Record<PropertyKey, never>
        Returns: {
          computed_ugx: number
          kind: string
          resident_id: string
          resident_name: string
        }[]
      }
      my_talent_id: { Args: Record<PropertyKey, never>; Returns: string }
      next_doc_number: {
        Args: { _code: string; _on?: string }
        Returns: string
      }
      next_invoice_number: { Args: Record<PropertyKey, never>; Returns: string }
      notify_client: {
        Args: {
          _body: string
          _key: string
          _path: string
          _resident: string
          _title: string
          _type: string
        }
        Returns: undefined
      }
      notify_resident_handler: {
        Args: {
          _body: string
          _key: string
          _path: string
          _resident: string
          _title: string
          _type: string
        }
        Returns: undefined
      }
      open_direct_chat: { Args: { _target_user: string }; Returns: string }
      ops_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      personal_todo_next_date: {
        Args: { _after: string; _dom: number; _due: string; _repeat: string }
        Returns: string
      }
      personal_todo_occurs_on: {
        Args: { _d: string; _dom: number; _due: string; _repeat: string }
        Returns: boolean
      }
      pin_try: { Args: { _pin: string; _user_id: string }; Returns: boolean }
      prepare_due_push_reminders: { Args: { _now?: string }; Returns: number }
      prepare_personal_todo_reminders: {
        Args: { _now?: string }
        Returns: number
      }
      preview_client_lifecycle: {
        Args: Record<PropertyKey, never>
        Returns: {
          current_status: string
          name: string
          new_status: string
          reason: string
          resident_id: string
        }[]
      }
      publish_approval_workflow: {
        Args: { _version_id: string; _workflow_id: string }
        Returns: undefined
      }
      publish_sop: { Args: { _id: string; _note: string }; Returns: number }
      purge_activity_log: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      push_enabled_users: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      queue_push: {
        Args: {
          _actor: string
          _available_at?: string
          _body: string
          _category: string
          _entity_id: string
          _entity_type: string
          _event_key: string
          _event_type: string
          _path: string
          _recipient: string
          _title: string
        }
        Returns: undefined
      }
      raise_bill_for_source: {
        Args: { _id: string; _kind: string }
        Returns: string
      }
      raise_recurring_invoices: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      recompute_all_lifecycles: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      recompute_bill_paid: { Args: { _id: string }; Returns: undefined }
      recompute_invoice_paid: {
        Args: { _invoice_id: string }
        Returns: undefined
      }
      recompute_resident_lifecycle: {
        Args: { _resident_id: string }
        Returns: string
      }
      record_cash_entry: {
        Args: {
          _amount: number
          _category: string
          _charge?: number
          _counterparty_name: string
          _direction: string
          _entry_date: string
          _note?: string
          _reference?: string
          _resident_id?: string
          _tid?: string
          _wallet_id: string
        }
        Returns: string
      }
      record_loan_repayment: {
        Args: {
          _amount: number
          _loan_id: string
          _method?: string
          _method_reference?: string
          _note?: string
          _paid_on?: string
        }
        Returns: string
      }
      record_payment: {
        Args: {
          _invoice_no?: string
          _invoice_path?: string
          _method: string
          _method_reference?: string
          _note?: string
          _paid_on?: string
          _pin?: string
          _second_pin?: string
          _second_user?: string
          _source_id: string
          _source_kind: string
          _wallet_id?: string
        }
        Returns: string
      }
      register_push_device: {
        Args: {
          _label: string
          _platform: string
          _token: string
          _user_agent: string
        }
        Returns: undefined
      }
      release_production_funds: {
        Args: { _charge: number; _from: string; _id: string; _tid: string }
        Returns: undefined
      }
      remove_from_shoot_day: {
        Args: { _content_id: string }
        Returns: undefined
      }
      reopen_period: {
        Args: { _month: string; _reason: string }
        Returns: undefined
      }
      request_production_funds: {
        Args: { _amount: number; _budget: string; _purpose: string }
        Returns: string
      }
      resident_options: {
        Args: Record<PropertyKey, never>
        Returns: {
          contact_user_id: string
          handler_user_id: string
          id: string
          name: string
          territory: string
        }[]
      }
      resident_records: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          contact_user_id: string
          created_at: string
          email: string
          handler_user_id: string
          id: string
          invited_at: string
          name: string
          notes: string
          since: string
          status: string
          territory: string
          user_id: string
          visible: boolean
        }[]
      }
      resolve_website_resident: {
        Args: {
          _email?: string
          _name?: string
          _project_ids: string[]
          _resident_id?: string
          _since?: string
          _territory?: string
        }
        Returns: string
      }
      restore_cash_entries: { Args: { _batch: string }; Returns: number }
      restore_post: { Args: { _id: string }; Returns: undefined }
      return_contract: {
        Args: { _id: string; _note: string }
        Returns: undefined
      }
      reverse_cashbook_entry: {
        Args: { _id: string; _reason: string }
        Returns: string
      }
      reverse_transaction: {
        Args: { _reason: string; _txn_id: string }
        Returns: string
      }
      run_attendance_reminders: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      run_contract_lifecycle_daily: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      run_crew_deadlines: { Args: Record<PropertyKey, never>; Returns: number }
      run_due_reminders: { Args: Record<PropertyKey, never>; Returns: number }
      run_handler_morning_brief: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      run_staff_expiry_alerts: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      run_staff_morning_brief: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      sales_move_opportunity: {
        Args: { _id: string; _reason?: string; _stage: string }
        Returns: undefined
      }
      sales_onboard_resident: {
        Args: { _opportunity_id: string }
        Returns: string
      }
      sales_submit_offer: { Args: { _offer_id: string }; Returns: string }
      save_content_team: {
        Args: { _content: string; _gone?: string[]; _team: Json }
        Returns: string[]
      }
      save_finance_account: {
        Args: {
          _account_number: string
          _active: boolean
          _color: string
          _id: string
          _kind: string
          _name: string
          _opening: number
          _opening_date: string
        }
        Returns: string
      }
      save_task_people: {
        Args: { _due: string; _people: string[]; _task: string }
        Returns: string[]
      }
      send_weekly_finance_pack: {
        Args: { _metrics: Json; _note: string; _week_start: string }
        Returns: string
      }
      set_client_handler: {
        Args: { _resident_id: string; _user_id: string }
        Returns: undefined
      }
      set_client_lifecycle_enforced: { Args: { _on: boolean }; Returns: number }
      set_client_pay: {
        Args: { _people: Json; _resident_id: string; _retainer_ugx: number }
        Returns: undefined
      }
      set_contract_prior_payment: {
        Args: { _amount: number; _id: string; _note?: string }
        Returns: undefined
      }
      set_entry_payment_details: {
        Args: { _charge: number; _id: string; _tid: string }
        Returns: undefined
      }
      set_entry_reconciled: {
        Args: { _id: string; _on: boolean }
        Returns: undefined
      }
      set_payment_pin: {
        Args: { _current_pin?: string; _pin: string }
        Returns: undefined
      }
      set_posted_date: { Args: { _day: string; _id: string }; Returns: string }
      set_resident_logo: {
        Args: { _path: string; _resident_id: string }
        Returns: undefined
      }
      set_resident_notes: {
        Args: { _notes: string; _resident_id: string }
        Returns: undefined
      }
      settle_invoice: {
        Args: {
          _amount: number
          _invoice_id: string
          _note?: string
          _paid_on?: string
          _reference: string
          _wallet_id: string
        }
        Returns: string
      }
      shoot_day_brief: { Args: { _id: string }; Returns: Json }
      show_limit: { Args: Record<PropertyKey, never>; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      sign_period_close: {
        Args: { _month: string; _note?: string }
        Returns: undefined
      }
      snooze_personal_todo: {
        Args: { _id: string; _until: string }
        Returns: {
          created_at: string
          done_at: string | null
          due_date: string | null
          due_time: string | null
          id: string
          note: string | null
          owner_user_id: string
          remind_minutes: number | null
          repeat: string
          repeat_dom: number | null
          snoozed_until: string | null
          source_ref: string | null
          timezone: string
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "personal_todos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      staff_notify: {
        Args: {
          _bell?: boolean
          _body: string
          _cat: string
          _key: string
          _path: string
          _title: string
          _type: string
          _uid: string
        }
        Returns: boolean
      }
      staff_options: {
        Args: Record<PropertyKey, never>
        Returns: {
          phone_on: boolean
          user_id: string
        }[]
      }
      start_approval: {
        Args: {
          _amount?: number
          _context?: Json
          _detail?: string
          _entity_id: string
          _entity_type: string
          _title: string
          _workflow_key: string
        }
        Returns: string
      }
      start_resident_onboarding: {
        Args: { _established?: boolean; _id: string }
        Returns: number
      }
      start_shoot_day: { Args: { _day_id: string }; Returns: undefined }
      submit_contract_for_approval: {
        Args: { _id: string }
        Returns: undefined
      }
      submit_production_estimate: {
        Args: { _estimate: number; _month: string; _note: string }
        Returns: string
      }
      tier_available_counts: {
        Args: { _event_id: string }
        Returns: {
          available: number
          tier_id: string
        }[]
      }
      tier_sold_count: { Args: { _tier_id: string }; Returns: number }
      touch_presence: {
        Args: { _path?: string; _user_agent?: string }
        Returns: undefined
      }
      transfer_between_accounts: {
        Args: {
          _amount: number
          _charge?: number
          _entry_date: string
          _from: string
          _note?: string
          _tid?: string
          _to: string
        }
        Returns: string
      }
      transfer_between_wallets: {
        Args: {
          _amount: number
          _entry_date: string
          _from: string
          _note?: string
          _to: string
        }
        Returns: string
      }
      update_leadership_task: {
        Args: { _message?: string; _status: string; _task_id: string }
        Returns: undefined
      }
      users_with_roles: {
        Args: { _roles: Database["public"]["Enums"]["app_role"][] }
        Returns: string[]
      }
      wallet_balances: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: boolean
          balance: number
          kind: string
          money_in: number
          money_out: number
          sort: number
          wallet_id: string
          wallet_name: string
        }[]
      }
    }
    Enums: {
      app_role:
        | "admin"
        | "user"
        | "resident"
        | "event_manager"
        | "scanner"
        | "viewer"
        | "site_editor"
        | "founder"
        | "creative_director"
        | "managing_director"
        | "sales_head"
        | "finance_ops"
        | "creative"
        | "legal"
        | "client"
        | "strategist"
        | "team_member"
        | "operations_manager"
        | "talent"
        | "communications"
        | "designer"
        | "hr"
        | "client_relations"
        | "talent_director"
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
    Enums: {
      app_role: [
        "admin",
        "user",
        "resident",
        "event_manager",
        "scanner",
        "viewer",
        "site_editor",
        "founder",
        "creative_director",
        "managing_director",
        "sales_head",
        "finance_ops",
        "creative",
        "legal",
        "client",
        "strategist",
        "team_member",
        "operations_manager",
        "talent",
        "communications",
        "designer",
        "hr",
        "client_relations",
        "talent_director",
      ],
    },
  },
} as const
