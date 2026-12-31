export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: { Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json }; Returns: Json };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      activity_log: {
        Row: {
          action: string;
          actor_id: string | null;
          actor_name: string | null;
          at: string;
          changes: Json;
          entity: string;
          entity_id: string | null;
          id: number;
          label: string | null;
          org_id: string;
          startup_id: string | null;
          startup_name: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          actor_name?: string | null;
          at?: string;
          changes?: Json;
          entity: string;
          entity_id?: string | null;
          id?: never;
          label?: string | null;
          org_id: string;
          startup_id?: string | null;
          startup_name?: string | null;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          actor_name?: string | null;
          at?: string;
          changes?: Json;
          entity?: string;
          entity_id?: string | null;
          id?: never;
          label?: string | null;
          org_id?: string;
          startup_id?: string | null;
          startup_name?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "activity_log_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      allotment_seats: {
        Row: {
          allotment_id: string;
          during: unknown;
          org_id: string;
          seat_id: string;
        };
        ComputedFields: never;
        Insert: {
          allotment_id: string;
          during: unknown;
          org_id: string;
          seat_id: string;
        };
        Update: {
          allotment_id?: string;
          during?: unknown;
          org_id?: string;
          seat_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "allotment_seats_allotment_id_fkey";
            columns: ["allotment_id"];
            isOneToOne: false;
            referencedRelation: "allotments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "allotment_seats_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "allotment_seats_seat_id_fkey";
            columns: ["seat_id"];
            isOneToOne: false;
            referencedRelation: "seats";
            referencedColumns: ["id"];
          },
        ];
      };
      allotments: {
        Row: {
          created_at: string;
          end_date: string | null;
          escalation_every_months: number;
          escalation_pct: number;
          escalation_start: string | null;
          id: string;
          monthly_price: number;
          note: string | null;
          org_id: string;
          quantity: number;
          seat_plan_id: string;
          start_date: string;
          startup_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          end_date?: string | null;
          escalation_every_months?: number;
          escalation_pct?: number;
          escalation_start?: string | null;
          id?: string;
          monthly_price: number;
          note?: string | null;
          org_id: string;
          quantity?: number;
          seat_plan_id: string;
          start_date: string;
          startup_id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          end_date?: string | null;
          escalation_every_months?: number;
          escalation_pct?: number;
          escalation_start?: string | null;
          id?: string;
          monthly_price?: number;
          note?: string | null;
          org_id?: string;
          quantity?: number;
          seat_plan_id?: string;
          start_date?: string;
          startup_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "allotments_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "allotments_seat_plan_id_fkey";
            columns: ["seat_plan_id"];
            isOneToOne: false;
            referencedRelation: "seat_plans";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "allotments_startup_id_fkey";
            columns: ["startup_id"];
            isOneToOne: false;
            referencedRelation: "startups";
            referencedColumns: ["id"];
          },
        ];
      };
      bookings: {
        Row: {
          admin_note: string | null;
          amount: number;
          av_requirements: NonNullable<Json>;
          created_at: string;
          credits_used: number;
          during: unknown;
          ends_at: string;
          external_name: string | null;
          id: string;
          is_overage: boolean;
          org_id: string;
          overage_credits: number;
          purpose: string;
          rate_per_credit: number;
          reviewed_at: string | null;
          reviewed_by: string | null;
          space_id: string;
          starts_at: string;
          startup_id: string | null;
          status: Database["public"]["Enums"]["booking_status"];
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          admin_note?: string | null;
          amount?: number;
          av_requirements?: NonNullable<Json>;
          created_at?: string;
          credits_used?: number;
          during: unknown;
          ends_at?: never;
          external_name?: string | null;
          id?: string;
          is_overage?: never;
          org_id: string;
          overage_credits?: number;
          purpose: string;
          rate_per_credit?: number;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          space_id: string;
          starts_at?: never;
          startup_id?: string | null;
          status: Database["public"]["Enums"]["booking_status"];
          updated_at?: string;
          user_id: string;
        };
        Update: {
          admin_note?: string | null;
          amount?: number;
          av_requirements?: NonNullable<Json>;
          created_at?: string;
          credits_used?: number;
          during?: unknown;
          ends_at?: never;
          external_name?: string | null;
          id?: string;
          is_overage?: never;
          org_id?: string;
          overage_credits?: number;
          purpose?: string;
          rate_per_credit?: number;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          space_id?: string;
          starts_at?: never;
          startup_id?: string | null;
          status?: Database["public"]["Enums"]["booking_status"];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "bookings_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookings_reviewed_by_fkey";
            columns: ["reviewed_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookings_space_id_fkey";
            columns: ["space_id"];
            isOneToOne: false;
            referencedRelation: "spaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookings_startup_id_fkey";
            columns: ["startup_id"];
            isOneToOne: false;
            referencedRelation: "startups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookings_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      buildings: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          org_id: string;
          property_id: string;
          sort_order: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
          org_id: string;
          property_id: string;
          sort_order?: number;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          org_id?: string;
          property_id?: string;
          sort_order?: number;
        };
        Relationships: [
          {
            foreignKeyName: "buildings_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "buildings_property_id_fkey";
            columns: ["property_id"];
            isOneToOne: false;
            referencedRelation: "properties";
            referencedColumns: ["id"];
          },
        ];
      };
      consumptions: {
        Row: {
          amount: number;
          booking_id: string | null;
          chargeable: boolean;
          created_at: string;
          created_by: string | null;
          description: string;
          external_ref: string | null;
          id: string;
          invoice_id: string | null;
          month: string;
          org_id: string;
          quantity: number;
          revenue_head: string;
          source: string;
          startup_id: string;
          unit_price: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          amount?: number;
          booking_id?: string | null;
          chargeable?: boolean;
          created_at?: string;
          created_by?: string | null;
          description: string;
          external_ref?: string | null;
          id?: string;
          invoice_id?: string | null;
          month: string;
          org_id: string;
          quantity?: number;
          revenue_head?: string;
          source?: string;
          startup_id: string;
          unit_price?: number;
          updated_at?: string;
        };
        Update: {
          amount?: number;
          booking_id?: string | null;
          chargeable?: boolean;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          external_ref?: string | null;
          id?: string;
          invoice_id?: string | null;
          month?: string;
          org_id?: string;
          quantity?: number;
          revenue_head?: string;
          source?: string;
          startup_id?: string;
          unit_price?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "consumptions_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: true;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "consumptions_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: true;
            referencedRelation: "v_overage_billable";
            referencedColumns: ["booking_id"];
          },
          {
            foreignKeyName: "consumptions_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: true;
            referencedRelation: "v_space_busy_slots";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "consumptions_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "consumptions_invoice_id_fkey";
            columns: ["invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoices";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "consumptions_invoice_id_fkey";
            columns: ["invoice_id"];
            isOneToOne: false;
            referencedRelation: "v_invoice_balances";
            referencedColumns: ["invoice_id"];
          },
          {
            foreignKeyName: "consumptions_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "consumptions_startup_id_fkey";
            columns: ["startup_id"];
            isOneToOne: false;
            referencedRelation: "startups";
            referencedColumns: ["id"];
          },
        ];
      };
      credit_ledger: {
        Row: {
          amount: number;
          booking_id: string | null;
          created_at: string;
          credit_term_id: string | null;
          id: string;
          note: string | null;
          period_month: string;
          startup_id: string;
          type: Database["public"]["Enums"]["ledger_type"];
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          booking_id?: string | null;
          created_at?: string;
          credit_term_id?: string | null;
          id?: string;
          note?: string | null;
          period_month: string;
          startup_id: string;
          type: Database["public"]["Enums"]["ledger_type"];
        };
        Update: {
          amount?: number;
          booking_id?: string | null;
          created_at?: string;
          credit_term_id?: string | null;
          id?: string;
          note?: string | null;
          period_month?: string;
          startup_id?: string;
          type?: Database["public"]["Enums"]["ledger_type"];
        };
        Relationships: [
          {
            foreignKeyName: "credit_ledger_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "credit_ledger_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "v_overage_billable";
            referencedColumns: ["booking_id"];
          },
          {
            foreignKeyName: "credit_ledger_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "v_space_busy_slots";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "credit_ledger_startup_id_fkey";
            columns: ["startup_id"];
            isOneToOne: false;
            referencedRelation: "startups";
            referencedColumns: ["id"];
          },
        ];
      };
      credit_terms: {
        Row: {
          applies_to: string;
          created_at: string;
          end_month: string;
          id: string;
          is_active: boolean;
          kind: string;
          org_id: string;
          remarks: string | null;
          start_month: string;
          startup_id: string;
          value: number;
        };
        ComputedFields: never;
        Insert: {
          applies_to?: string;
          created_at?: string;
          end_month: string;
          id?: string;
          is_active?: boolean;
          kind: string;
          org_id: string;
          remarks?: string | null;
          start_month: string;
          startup_id: string;
          value: number;
        };
        Update: {
          applies_to?: string;
          created_at?: string;
          end_month?: string;
          id?: string;
          is_active?: boolean;
          kind?: string;
          org_id?: string;
          remarks?: string | null;
          start_month?: string;
          startup_id?: string;
          value?: number;
        };
        Relationships: [
          {
            foreignKeyName: "credit_terms_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "credit_terms_startup_id_fkey";
            columns: ["startup_id"];
            isOneToOne: false;
            referencedRelation: "startups";
            referencedColumns: ["id"];
          },
        ];
      };
      deposit_entries: {
        Row: {
          amount: number;
          created_at: string;
          description: string | null;
          due_date: string;
          id: string;
          kind: string;
          org_id: string;
          received: boolean;
          received_date: string | null;
          startup_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          created_at?: string;
          description?: string | null;
          due_date: string;
          id?: string;
          kind?: string;
          org_id: string;
          received?: boolean;
          received_date?: string | null;
          startup_id: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          description?: string | null;
          due_date?: string;
          id?: string;
          kind?: string;
          org_id?: string;
          received?: boolean;
          received_date?: string | null;
          startup_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "deposit_entries_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "deposit_entries_startup_id_fkey";
            columns: ["startup_id"];
            isOneToOne: false;
            referencedRelation: "startups";
            referencedColumns: ["id"];
          },
        ];
      };
      document_files: {
        Row: {
          created_at: string;
          file_name: string;
          id: string;
          mime_type: string | null;
          org_id: string;
          path: string;
          size_bytes: number;
          startup_document_id: string;
          startup_id: string;
          uploaded_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          file_name: string;
          id?: string;
          mime_type?: string | null;
          org_id: string;
          path: string;
          size_bytes?: number;
          startup_document_id: string;
          startup_id: string;
          uploaded_by?: string | null;
        };
        Update: {
          created_at?: string;
          file_name?: string;
          id?: string;
          mime_type?: string | null;
          org_id?: string;
          path?: string;
          size_bytes?: number;
          startup_document_id?: string;
          startup_id?: string;
          uploaded_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "document_files_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "document_files_startup_document_id_fkey";
            columns: ["startup_document_id"];
            isOneToOne: false;
            referencedRelation: "startup_documents";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "document_files_startup_id_fkey";
            columns: ["startup_id"];
            isOneToOne: false;
            referencedRelation: "startups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "document_files_uploaded_by_fkey";
            columns: ["uploaded_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      document_types: {
        Row: {
          category: string;
          created_at: string;
          id: string;
          is_active: boolean;
          name: string;
          org_id: string;
          renewable: boolean;
          required: boolean;
          sort_order: number;
        };
        ComputedFields: never;
        Insert: {
          category?: string;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name: string;
          org_id: string;
          renewable?: boolean;
          required?: boolean;
          sort_order?: number;
        };
        Update: {
          category?: string;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name?: string;
          org_id?: string;
          renewable?: boolean;
          required?: boolean;
          sort_order?: number;
        };
        Relationships: [
          {
            foreignKeyName: "document_types_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      enquiries: {
        Row: {
          city: string | null;
          contact_name: string;
          created_at: string;
          designation: string | null;
          email: string;
          id: string;
          message: string | null;
          org_name: string;
          org_type: string;
          organization_id: string | null;
          phone: string | null;
          rooms_count: number | null;
          staff_count: number | null;
          startups_count: number | null;
          status: string;
          website: string | null;
        };
        ComputedFields: never;
        Insert: {
          city?: string | null;
          contact_name: string;
          created_at?: string;
          designation?: string | null;
          email: string;
          id?: string;
          message?: string | null;
          org_name: string;
          org_type: string;
          organization_id?: string | null;
          phone?: string | null;
          rooms_count?: number | null;
          staff_count?: number | null;
          startups_count?: number | null;
          status?: string;
          website?: string | null;
        };
        Update: {
          city?: string | null;
          contact_name?: string;
          created_at?: string;
          designation?: string | null;
          email?: string;
          id?: string;
          message?: string | null;
          org_name?: string;
          org_type?: string;
          organization_id?: string | null;
          phone?: string | null;
          rooms_count?: number | null;
          staff_count?: number | null;
          startups_count?: number | null;
          status?: string;
          website?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "enquiries_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      floors: {
        Row: {
          building_id: string;
          created_at: string;
          id: string;
          level: number;
          name: string;
          org_id: string;
          plan_height: number | null;
          plan_url: string | null;
          plan_width: number | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          building_id: string;
          created_at?: string;
          id?: string;
          level?: number;
          name: string;
          org_id: string;
          plan_height?: number | null;
          plan_url?: string | null;
          plan_width?: number | null;
          updated_at?: string;
        };
        Update: {
          building_id?: string;
          created_at?: string;
          id?: string;
          level?: number;
          name?: string;
          org_id?: string;
          plan_height?: number | null;
          plan_url?: string | null;
          plan_width?: number | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "floors_building_id_fkey";
            columns: ["building_id"];
            isOneToOne: false;
            referencedRelation: "buildings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "floors_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      invoice_counters: {
        Row: {
          fy: string;
          last_no: number;
          org_id: string;
          series: string;
        };
        ComputedFields: never;
        Insert: {
          fy: string;
          last_no?: number;
          org_id: string;
          series?: string;
        };
        Update: {
          fy?: string;
          last_no?: number;
          org_id?: string;
          series?: string;
        };
        Relationships: [
          {
            foreignKeyName: "invoice_counters_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      invoices: {
        Row: {
          bill_to_address: string | null;
          bill_to_gstin: string | null;
          bill_to_name: string;
          cgst: number;
          created_at: string;
          created_by: string | null;
          due_date: string;
          id: string;
          igst: number;
          invoice_date: string;
          invoice_no: string | null;
          invoice_type: string;
          issued_at: string | null;
          lines: NonNullable<Json>;
          net_amount: number;
          notes: string | null;
          org_id: string;
          place_of_supply: string | null;
          ref_invoice_id: string | null;
          service_month: string;
          sgst: number;
          startup_id: string;
          status: string;
          tenant_code: string | null;
          total: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          bill_to_address?: string | null;
          bill_to_gstin?: string | null;
          bill_to_name: string;
          cgst?: number;
          created_at?: string;
          created_by?: string | null;
          due_date: string;
          id?: string;
          igst?: number;
          invoice_date: string;
          invoice_no?: string | null;
          invoice_type: string;
          issued_at?: string | null;
          lines?: NonNullable<Json>;
          net_amount?: number;
          notes?: string | null;
          org_id: string;
          place_of_supply?: string | null;
          ref_invoice_id?: string | null;
          service_month: string;
          sgst?: number;
          startup_id: string;
          status?: string;
          tenant_code?: string | null;
          total?: number;
          updated_at?: string;
        };
        Update: {
          bill_to_address?: string | null;
          bill_to_gstin?: string | null;
          bill_to_name?: string;
          cgst?: number;
          created_at?: string;
          created_by?: string | null;
          due_date?: string;
          id?: string;
          igst?: number;
          invoice_date?: string;
          invoice_no?: string | null;
          invoice_type?: string;
          issued_at?: string | null;
          lines?: NonNullable<Json>;
          net_amount?: number;
          notes?: string | null;
          org_id?: string;
          place_of_supply?: string | null;
          ref_invoice_id?: string | null;
          service_month?: string;
          sgst?: number;
          startup_id?: string;
          status?: string;
          tenant_code?: string | null;
          total?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "invoices_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoices_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoices_ref_invoice_id_fkey";
            columns: ["ref_invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoices";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoices_ref_invoice_id_fkey";
            columns: ["ref_invoice_id"];
            isOneToOne: false;
            referencedRelation: "v_invoice_balances";
            referencedColumns: ["invoice_id"];
          },
          {
            foreignKeyName: "invoices_startup_id_fkey";
            columns: ["startup_id"];
            isOneToOne: false;
            referencedRelation: "startups";
            referencedColumns: ["id"];
          },
        ];
      };
      join_requests: {
        Row: {
          created_at: string;
          email: string;
          founder_name: string;
          id: string;
          message: string | null;
          org_id: string;
          phone: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          startup_id: string | null;
          startup_name: string;
          status: string;
          team_size: number | null;
          website: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email: string;
          founder_name: string;
          id?: string;
          message?: string | null;
          org_id: string;
          phone?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          startup_id?: string | null;
          startup_name: string;
          status?: string;
          team_size?: number | null;
          website?: string | null;
        };
        Update: {
          created_at?: string;
          email?: string;
          founder_name?: string;
          id?: string;
          message?: string | null;
          org_id?: string;
          phone?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          startup_id?: string | null;
          startup_name?: string;
          status?: string;
          team_size?: number | null;
          website?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "join_requests_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "join_requests_reviewed_by_fkey";
            columns: ["reviewed_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "join_requests_startup_id_fkey";
            columns: ["startup_id"];
            isOneToOne: false;
            referencedRelation: "startups";
            referencedColumns: ["id"];
          },
        ];
      };
      organizations: {
        Row: {
          address: string | null;
          brand_color: string;
          city: string | null;
          contact_email: string | null;
          contact_phone: string | null;
          created_at: string;
          credit_note_prefix: string;
          credits_drawing_board: number;
          credits_launchpad: number;
          credits_liftoff: number;
          debit_note_prefix: string;
          gst_rate: number;
          gstin: string | null;
          id: string;
          invoice_prefix: string;
          is_active: boolean;
          login_message: string | null;
          logo_url: string | null;
          name: string;
          org_type: string;
          payment_terms_days: number;
          sac_code: string;
          slug: string;
          state: string | null;
          tagline: string | null;
          updated_at: string;
          website: string | null;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          brand_color?: string;
          city?: string | null;
          contact_email?: string | null;
          contact_phone?: string | null;
          created_at?: string;
          credit_note_prefix?: string;
          credits_drawing_board?: number;
          credits_launchpad?: number;
          credits_liftoff?: number;
          debit_note_prefix?: string;
          gst_rate?: number;
          gstin?: string | null;
          id?: string;
          invoice_prefix?: string;
          is_active?: boolean;
          login_message?: string | null;
          logo_url?: string | null;
          name: string;
          org_type?: string;
          payment_terms_days?: number;
          sac_code?: string;
          slug: string;
          state?: string | null;
          tagline?: string | null;
          updated_at?: string;
          website?: string | null;
        };
        Update: {
          address?: string | null;
          brand_color?: string;
          city?: string | null;
          contact_email?: string | null;
          contact_phone?: string | null;
          created_at?: string;
          credit_note_prefix?: string;
          credits_drawing_board?: number;
          credits_launchpad?: number;
          credits_liftoff?: number;
          debit_note_prefix?: string;
          gst_rate?: number;
          gstin?: string | null;
          id?: string;
          invoice_prefix?: string;
          is_active?: boolean;
          login_message?: string | null;
          logo_url?: string | null;
          name?: string;
          org_type?: string;
          payment_terms_days?: number;
          sac_code?: string;
          slug?: string;
          state?: string | null;
          tagline?: string | null;
          updated_at?: string;
          website?: string | null;
        };
        Relationships: [];
      };
      payments: {
        Row: {
          amount: number;
          created_at: string;
          created_by: string | null;
          id: string;
          invoice_id: string | null;
          mode: string;
          note: string | null;
          org_id: string;
          received_on: string;
          reference: string | null;
          startup_id: string;
          tds_amount: number;
        };
        ComputedFields: never;
        Insert: {
          amount?: number;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          invoice_id?: string | null;
          mode?: string;
          note?: string | null;
          org_id: string;
          received_on: string;
          reference?: string | null;
          startup_id: string;
          tds_amount?: number;
        };
        Update: {
          amount?: number;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          invoice_id?: string | null;
          mode?: string;
          note?: string | null;
          org_id?: string;
          received_on?: string;
          reference?: string | null;
          startup_id?: string;
          tds_amount?: number;
        };
        Relationships: [
          {
            foreignKeyName: "payments_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_invoice_id_fkey";
            columns: ["invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoices";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_invoice_id_fkey";
            columns: ["invoice_id"];
            isOneToOne: false;
            referencedRelation: "v_invoice_balances";
            referencedColumns: ["invoice_id"];
          },
          {
            foreignKeyName: "payments_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_startup_id_fkey";
            columns: ["startup_id"];
            isOneToOne: false;
            referencedRelation: "startups";
            referencedColumns: ["id"];
          },
        ];
      };
      properties: {
        Row: {
          address: string | null;
          created_at: string;
          credit_bands: NonNullable<Json>;
          credit_rule: string;
          credit_value: number;
          credits_per_seat: number;
          id: string;
          is_active: boolean;
          name: string;
          org_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          created_at?: string;
          credit_bands?: NonNullable<Json>;
          credit_rule?: string;
          credit_value?: number;
          credits_per_seat?: number;
          id?: string;
          is_active?: boolean;
          name: string;
          org_id: string;
          updated_at?: string;
        };
        Update: {
          address?: string | null;
          created_at?: string;
          credit_bands?: NonNullable<Json>;
          credit_rule?: string;
          credit_value?: number;
          credits_per_seat?: number;
          id?: string;
          is_active?: boolean;
          name?: string;
          org_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "properties_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      seat_plans: {
        Row: {
          created_at: string;
          id: string;
          is_active: boolean;
          monthly_price: number;
          name: string;
          org_id: string;
          property_id: string;
          seats: number;
          units_total: number | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          monthly_price: number;
          name: string;
          org_id: string;
          property_id: string;
          seats: number;
          units_total?: number | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          monthly_price?: number;
          name?: string;
          org_id?: string;
          property_id?: string;
          seats?: number;
          units_total?: number | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "seat_plans_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "seat_plans_property_id_fkey";
            columns: ["property_id"];
            isOneToOne: false;
            referencedRelation: "properties";
            referencedColumns: ["id"];
          },
        ];
      };
      seats: {
        Row: {
          area_sqft: number | null;
          capacity: number;
          created_at: string;
          description: string | null;
          floor_id: string;
          id: string;
          is_active: boolean;
          kind: string;
          name: string;
          org_id: string;
          pos_h: number | null;
          pos_w: number | null;
          pos_x: number | null;
          pos_y: number | null;
          seat_plan_id: string | null;
          space_id: string | null;
          unit_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          area_sqft?: number | null;
          capacity?: number;
          created_at?: string;
          description?: string | null;
          floor_id: string;
          id?: string;
          is_active?: boolean;
          kind?: string;
          name: string;
          org_id: string;
          pos_h?: number | null;
          pos_w?: number | null;
          pos_x?: number | null;
          pos_y?: number | null;
          seat_plan_id?: string | null;
          space_id?: string | null;
          unit_id: string;
          updated_at?: string;
        };
        Update: {
          area_sqft?: number | null;
          capacity?: number;
          created_at?: string;
          description?: string | null;
          floor_id?: string;
          id?: string;
          is_active?: boolean;
          kind?: string;
          name?: string;
          org_id?: string;
          pos_h?: number | null;
          pos_w?: number | null;
          pos_x?: number | null;
          pos_y?: number | null;
          seat_plan_id?: string | null;
          space_id?: string | null;
          unit_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "seats_floor_id_fkey";
            columns: ["floor_id"];
            isOneToOne: false;
            referencedRelation: "floors";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "seats_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "seats_seat_plan_id_fkey";
            columns: ["seat_plan_id"];
            isOneToOne: false;
            referencedRelation: "seat_plans";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "seats_space_id_fkey";
            columns: ["space_id"];
            isOneToOne: false;
            referencedRelation: "spaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "seats_unit_id_fkey";
            columns: ["unit_id"];
            isOneToOne: false;
            referencedRelation: "units";
            referencedColumns: ["id"];
          },
        ];
      };
      spaces: {
        Row: {
          capacity: number;
          category: Database["public"]["Enums"]["space_category"];
          color: string | null;
          created_at: string;
          description: string | null;
          external_hourly_rate: number | null;
          external_min_hours: number | null;
          full_day_price: number | null;
          half_day_price: number | null;
          hourly_credit_cost: number;
          id: string;
          is_active: boolean;
          is_bookable: boolean | null;
          location: string | null;
          name: string;
          org_id: string;
          outsiders_allowed: boolean;
          photo_urls: string[];
          property_id: string;
          requires_approval: boolean;
          startups_can_book: boolean;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          capacity: number;
          category: Database["public"]["Enums"]["space_category"];
          color?: string | null;
          created_at?: string;
          description?: string | null;
          external_hourly_rate?: number | null;
          external_min_hours?: number | null;
          full_day_price?: number | null;
          half_day_price?: number | null;
          hourly_credit_cost?: number;
          id?: string;
          is_active?: boolean;
          is_bookable?: never;
          location?: string | null;
          name: string;
          org_id: string;
          outsiders_allowed?: boolean;
          photo_urls?: string[];
          property_id: string;
          requires_approval?: boolean;
          startups_can_book?: boolean;
          updated_at?: string;
        };
        Update: {
          capacity?: number;
          category?: Database["public"]["Enums"]["space_category"];
          color?: string | null;
          created_at?: string;
          description?: string | null;
          external_hourly_rate?: number | null;
          external_min_hours?: number | null;
          full_day_price?: number | null;
          half_day_price?: number | null;
          hourly_credit_cost?: number;
          id?: string;
          is_active?: boolean;
          is_bookable?: never;
          location?: string | null;
          name?: string;
          org_id?: string;
          outsiders_allowed?: boolean;
          photo_urls?: string[];
          property_id?: string;
          requires_approval?: boolean;
          startups_can_book?: boolean;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "spaces_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "spaces_property_id_fkey";
            columns: ["property_id"];
            isOneToOne: false;
            referencedRelation: "properties";
            referencedColumns: ["id"];
          },
        ];
      };
      startup_documents: {
        Row: {
          applicable: boolean;
          document_type_id: string;
          expected_date: string | null;
          id: string;
          note: string | null;
          org_id: string;
          startup_id: string;
          updated_at: string;
          valid_until: string | null;
          verified_at: string | null;
          verified_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          applicable?: boolean;
          document_type_id: string;
          expected_date?: string | null;
          id?: string;
          note?: string | null;
          org_id: string;
          startup_id: string;
          updated_at?: string;
          valid_until?: string | null;
          verified_at?: string | null;
          verified_by?: string | null;
        };
        Update: {
          applicable?: boolean;
          document_type_id?: string;
          expected_date?: string | null;
          id?: string;
          note?: string | null;
          org_id?: string;
          startup_id?: string;
          updated_at?: string;
          valid_until?: string | null;
          verified_at?: string | null;
          verified_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "startup_documents_document_type_id_fkey";
            columns: ["document_type_id"];
            isOneToOne: false;
            referencedRelation: "document_types";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "startup_documents_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "startup_documents_startup_id_fkey";
            columns: ["startup_id"];
            isOneToOne: false;
            referencedRelation: "startups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "startup_documents_verified_by_fkey";
            columns: ["verified_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      startups: {
        Row: {
          accounting_poc: string | null;
          actual_handover_date: string | null;
          agreement_reg_date: string | null;
          agreement_reg_no: string | null;
          agreement_registered: boolean;
          agreement_signed: boolean;
          alias: string | null;
          bcc_emails: string | null;
          billing_address: string | null;
          billing_email: string | null;
          cabin_assigned: string | null;
          cc_emails: string | null;
          cin: string | null;
          city: string | null;
          collection_poc: string | null;
          contact_phone: string | null;
          contract_end: string;
          contract_start: string;
          created_at: string;
          credits_auto: boolean;
          deposit_months: number | null;
          external_ref: string | null;
          gstin: string | null;
          handover_date: string | null;
          id: string;
          invoice_terms: string | null;
          lease_approved_at: string | null;
          lease_approved_by: string | null;
          legal_name: string | null;
          lock_in_end: string | null;
          lock_in_months: number | null;
          monthly_credits: number;
          name: string;
          notice_date: string | null;
          notice_days: number | null;
          org_id: string;
          pan: string | null;
          payment_due_day: number | null;
          pincode: string | null;
          po_number: string | null;
          poc_alt_phone: string | null;
          poc_email: string | null;
          poc_job_title: string | null;
          poc_name: string | null;
          poc_phone: string | null;
          rent_free_days: number | null;
          security_deposit: number | null;
          source: string | null;
          space_type: string | null;
          stamp_duty: number | null;
          state: string | null;
          tan: string | null;
          tenant_code: string | null;
          tenant_status: string;
          tier: Database["public"]["Enums"]["incubation_tier"];
          unit_type: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          accounting_poc?: string | null;
          actual_handover_date?: string | null;
          agreement_reg_date?: string | null;
          agreement_reg_no?: string | null;
          agreement_registered?: boolean;
          agreement_signed?: boolean;
          alias?: string | null;
          bcc_emails?: string | null;
          billing_address?: string | null;
          billing_email?: string | null;
          cabin_assigned?: string | null;
          cc_emails?: string | null;
          cin?: string | null;
          city?: string | null;
          collection_poc?: string | null;
          contact_phone?: string | null;
          contract_end: string;
          contract_start: string;
          created_at?: string;
          credits_auto?: boolean;
          deposit_months?: number | null;
          external_ref?: string | null;
          gstin?: string | null;
          handover_date?: string | null;
          id?: string;
          invoice_terms?: string | null;
          lease_approved_at?: string | null;
          lease_approved_by?: string | null;
          legal_name?: string | null;
          lock_in_end?: string | null;
          lock_in_months?: number | null;
          monthly_credits: number;
          name: string;
          notice_date?: string | null;
          notice_days?: number | null;
          org_id: string;
          pan?: string | null;
          payment_due_day?: number | null;
          pincode?: string | null;
          po_number?: string | null;
          poc_alt_phone?: string | null;
          poc_email?: string | null;
          poc_job_title?: string | null;
          poc_name?: string | null;
          poc_phone?: string | null;
          rent_free_days?: number | null;
          security_deposit?: number | null;
          source?: string | null;
          space_type?: string | null;
          stamp_duty?: number | null;
          state?: string | null;
          tan?: string | null;
          tenant_code?: string | null;
          tenant_status?: string;
          tier?: Database["public"]["Enums"]["incubation_tier"];
          unit_type?: string | null;
          updated_at?: string;
        };
        Update: {
          accounting_poc?: string | null;
          actual_handover_date?: string | null;
          agreement_reg_date?: string | null;
          agreement_reg_no?: string | null;
          agreement_registered?: boolean;
          agreement_signed?: boolean;
          alias?: string | null;
          bcc_emails?: string | null;
          billing_address?: string | null;
          billing_email?: string | null;
          cabin_assigned?: string | null;
          cc_emails?: string | null;
          cin?: string | null;
          city?: string | null;
          collection_poc?: string | null;
          contact_phone?: string | null;
          contract_end?: string;
          contract_start?: string;
          created_at?: string;
          credits_auto?: boolean;
          deposit_months?: number | null;
          external_ref?: string | null;
          gstin?: string | null;
          handover_date?: string | null;
          id?: string;
          invoice_terms?: string | null;
          lease_approved_at?: string | null;
          lease_approved_by?: string | null;
          legal_name?: string | null;
          lock_in_end?: string | null;
          lock_in_months?: number | null;
          monthly_credits?: number;
          name?: string;
          notice_date?: string | null;
          notice_days?: number | null;
          org_id?: string;
          pan?: string | null;
          payment_due_day?: number | null;
          pincode?: string | null;
          po_number?: string | null;
          poc_alt_phone?: string | null;
          poc_email?: string | null;
          poc_job_title?: string | null;
          poc_name?: string | null;
          poc_phone?: string | null;
          rent_free_days?: number | null;
          security_deposit?: number | null;
          source?: string | null;
          space_type?: string | null;
          stamp_duty?: number | null;
          state?: string | null;
          tan?: string | null;
          tenant_code?: string | null;
          tenant_status?: string;
          tier?: Database["public"]["Enums"]["incubation_tier"];
          unit_type?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "startups_cabin_assigned_fkey";
            columns: ["cabin_assigned"];
            isOneToOne: false;
            referencedRelation: "spaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "startups_lease_approved_by_fkey";
            columns: ["lease_approved_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "startups_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      units: {
        Row: {
          color: string | null;
          created_at: string;
          description: string | null;
          floor_id: string;
          id: string;
          name: string;
          org_id: string;
        };
        ComputedFields: never;
        Insert: {
          color?: string | null;
          created_at?: string;
          description?: string | null;
          floor_id: string;
          id?: string;
          name: string;
          org_id: string;
        };
        Update: {
          color?: string | null;
          created_at?: string;
          description?: string | null;
          floor_id?: string;
          id?: string;
          name?: string;
          org_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "units_floor_id_fkey";
            columns: ["floor_id"];
            isOneToOne: false;
            referencedRelation: "floors";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "units_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      users: {
        Row: {
          created_at: string;
          email: string;
          full_name: string;
          id: string;
          is_active: boolean;
          org_id: string | null;
          role: Database["public"]["Enums"]["user_role"];
          startup_id: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email: string;
          full_name: string;
          id: string;
          is_active?: boolean;
          org_id?: string | null;
          role?: Database["public"]["Enums"]["user_role"];
          startup_id?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          email?: string;
          full_name?: string;
          id?: string;
          is_active?: boolean;
          org_id?: string | null;
          role?: Database["public"]["Enums"]["user_role"];
          startup_id?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "users_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "users_startup_id_fkey";
            columns: ["startup_id"];
            isOneToOne: false;
            referencedRelation: "startups";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      v_invoice_balances: {
        Row: {
          balance: number | null;
          credited: number;
          invoice_id: string;
          paid: number;
          startup_id: string;
          total: number;
        };
        ComputedFields: never;
        Insert: {
          balance?: never;
          credited?: never;
          invoice_id?: string | null;
          paid?: never;
          startup_id?: string | null;
          total?: number | null;
        };
        Update: {
          balance?: never;
          credited?: never;
          invoice_id?: string | null;
          paid?: never;
          startup_id?: string | null;
          total?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "invoices_startup_id_fkey";
            columns: ["startup_id"];
            isOneToOne: false;
            referencedRelation: "startups";
            referencedColumns: ["id"];
          },
        ];
      };
      v_monthly_credit_summary: {
        Row: {
          allocated: number;
          balance: number;
          deducted: number;
          period_month: string;
          refunded: number;
          startup_id: string;
          startup_name: string;
          tier: Database["public"]["Enums"]["incubation_tier"];
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "credit_ledger_startup_id_fkey";
            columns: ["startup_id"];
            isOneToOne: false;
            referencedRelation: "startups";
            referencedColumns: ["id"];
          },
        ];
      };
      v_overage_billable: {
        Row: {
          booked_by: string;
          booking_id: string;
          category: Database["public"]["Enums"]["space_category"];
          credits_used: number;
          ends_at: string | null;
          overage_amount: number | null;
          overage_credits: number;
          period_month: string | null;
          rate_per_credit: number;
          space_name: string;
          starts_at: string | null;
          startup_id: string | null;
          startup_name: string;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "bookings_startup_id_fkey";
            columns: ["startup_id"];
            isOneToOne: false;
            referencedRelation: "startups";
            referencedColumns: ["id"];
          },
        ];
      };
      v_space_busy_slots: {
        Row: {
          ends_at: string | null;
          id: string;
          space_id: string;
          starts_at: string | null;
          status: Database["public"]["Enums"]["booking_status"];
        };
        ComputedFields: never;
        Insert: {
          ends_at?: never;
          id?: string | null;
          space_id?: string | null;
          starts_at?: never;
          status?: Database["public"]["Enums"]["booking_status"] | null;
        };
        Update: {
          ends_at?: never;
          id?: string | null;
          space_id?: string | null;
          starts_at?: never;
          status?: Database["public"]["Enums"]["booking_status"] | null;
        };
        Relationships: [
          {
            foreignKeyName: "bookings_space_id_fkey";
            columns: ["space_id"];
            isOneToOne: false;
            referencedRelation: "spaces";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Functions: {
      add_default_document_types: { Args: { p_org: string }; Returns: undefined };
      add_starter_spaces: { Args: { p_org: string }; Returns: undefined };
      allot_seats: {
        Args: {
          p_end?: string;
          p_monthly_price: number;
          p_note?: string;
          p_seat_ids: string[];
          p_seat_plan_id: string;
          p_start: string;
          p_startup_id: string;
        };
        Returns: string;
      };
      apply_credit_terms: { Args: { p_month: string; p_startup_id: string }; Returns: undefined };
      cancel_booking: {
        Args: { p_booking_id: string; p_reason?: string };
        Returns: {
          admin_note: string | null;
          amount: number;
          av_requirements: NonNullable<Json>;
          created_at: string;
          credits_used: number;
          during: unknown;
          ends_at: string;
          external_name: string | null;
          id: string;
          is_overage: boolean;
          org_id: string;
          overage_credits: number;
          purpose: string;
          rate_per_credit: number;
          reviewed_at: string | null;
          reviewed_by: string | null;
          space_id: string;
          starts_at: string;
          startup_id: string | null;
          status: Database["public"]["Enums"]["booking_status"];
          updated_at: string;
          user_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "bookings";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      create_booking: {
        Args: {
          p_av_requirements?: Json;
          p_end: string;
          p_external_name?: string;
          p_purpose: string;
          p_space_id: string;
          p_start: string;
          p_startup_id?: string;
        };
        Returns: {
          admin_note: string | null;
          amount: number;
          av_requirements: NonNullable<Json>;
          created_at: string;
          credits_used: number;
          during: unknown;
          ends_at: string;
          external_name: string | null;
          id: string;
          is_overage: boolean;
          org_id: string;
          overage_credits: number;
          purpose: string;
          rate_per_credit: number;
          reviewed_at: string | null;
          reviewed_by: string | null;
          space_id: string;
          starts_at: string;
          startup_id: string | null;
          status: Database["public"]["Enums"]["booking_status"];
          updated_at: string;
          user_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "bookings";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      credit_balance: { Args: { p_month: string; p_startup_id: string }; Returns: number };
      current_app_role: { Args: Record<PropertyKey, never>; Returns: Database["public"]["Enums"]["user_role"] };
      current_org_id: { Args: Record<PropertyKey, never>; Returns: string };
      current_startup_id: { Args: Record<PropertyKey, never>; Returns: string };
      demo_reset: { Args: { p_max_age: unknown; p_payload: Json; p_slug: string }; Returns: boolean };
      ensure_monthly_allocation: { Args: { p_month: string; p_startup_id: string }; Returns: undefined };
      floor_occupancy: {
        Args: { p_date: string; p_floor_id: string };
        Returns: {
          end_date: string;
          is_mine: boolean;
          seat_id: string;
          start_date: string;
          startup_id: string;
          startup_name: string;
        }[];
      };
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_super_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      issue_invoice: {
        Args: { p_invoice_id: string };
        Returns: {
          bill_to_address: string | null;
          bill_to_gstin: string | null;
          bill_to_name: string;
          cgst: number;
          created_at: string;
          created_by: string | null;
          due_date: string;
          id: string;
          igst: number;
          invoice_date: string;
          invoice_no: string | null;
          invoice_type: string;
          issued_at: string | null;
          lines: NonNullable<Json>;
          net_amount: number;
          notes: string | null;
          org_id: string;
          place_of_supply: string | null;
          ref_invoice_id: string | null;
          service_month: string;
          sgst: number;
          startup_id: string;
          status: string;
          tenant_code: string | null;
          total: number;
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "invoices";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      ist_month: { Args: { ts: string }; Returns: string };
      org_tier_credits: { Args: { p_org: string; t: Database["public"]["Enums"]["incubation_tier"] }; Returns: number };
      property_seat_credits: {
        Args: {
          p_property: Omit<
            Database["public"]["Tables"]["properties"]["Row"],
            Database["public"]["Tables"]["properties"]["ComputedFields"]
          >;
          p_seats: number;
        };
        Returns: number;
      };
      refund_booking_credits: {
        Args: {
          p_booking: Omit<
            Database["public"]["Tables"]["bookings"]["Row"],
            Database["public"]["Tables"]["bookings"]["ComputedFields"]
          >;
          p_note: string;
        };
        Returns: undefined;
      };
      review_booking: {
        Args: { p_approve: boolean; p_booking_id: string; p_note?: string };
        Returns: {
          admin_note: string | null;
          amount: number;
          av_requirements: NonNullable<Json>;
          created_at: string;
          credits_used: number;
          during: unknown;
          ends_at: string;
          external_name: string | null;
          id: string;
          is_overage: boolean;
          org_id: string;
          overage_credits: number;
          purpose: string;
          rate_per_credit: number;
          reviewed_at: string | null;
          reviewed_by: string | null;
          space_id: string;
          starts_at: string;
          startup_id: string | null;
          status: Database["public"]["Enums"]["booking_status"];
          updated_at: string;
          user_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "bookings";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      startup_base_credits: { Args: { p_month: string; p_startup_id: string }; Returns: number };
      startup_month_credits: { Args: { p_month: string; p_startup_id: string }; Returns: number };
      startup_term_credits: { Args: { p_month: string; p_startup_id: string }; Returns: number };
      sync_booking_consumptions: { Args: { p_month: string }; Returns: number };
      term_months: { Args: { p_end: string; p_start: string }; Returns: number };
      tier_default_credits: { Args: { t: Database["public"]["Enums"]["incubation_tier"] }; Returns: number };
    };
    Enums: {
      booking_status: "AUTO_APPROVED" | "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "CANCELLED";
      incubation_tier: "DRAWING_BOARD" | "LAUNCHPAD" | "LIFTOFF";
      ledger_type: "ALLOCATION" | "DEDUCTION" | "REFUND";
      space_category:
        | "DEDICATED_WORKSTATION"
        | "OPEN_CUBICLE"
        | "ENCLOSED_CABIN"
        | "MEETING_ROOM"
        | "TELEPHONE_BOOTH"
        | "BOARDROOM"
        | "CONFERENCE_HALL"
        | "COURTYARD";
      user_role: "ADMIN" | "FOUNDER" | "MEMBER" | "SUPER_ADMIN" | "STAFF";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      booking_status: ["AUTO_APPROVED", "PENDING_APPROVAL", "APPROVED", "REJECTED", "CANCELLED"],
      incubation_tier: ["DRAWING_BOARD", "LAUNCHPAD", "LIFTOFF"],
      ledger_type: ["ALLOCATION", "DEDUCTION", "REFUND"],
      space_category: [
        "DEDICATED_WORKSTATION",
        "OPEN_CUBICLE",
        "ENCLOSED_CABIN",
        "MEETING_ROOM",
        "TELEPHONE_BOOTH",
        "BOARDROOM",
        "CONFERENCE_HALL",
        "COURTYARD",
      ],
      user_role: ["ADMIN", "FOUNDER", "MEMBER", "SUPER_ADMIN", "STAFF"],
    },
  },
} as const;
