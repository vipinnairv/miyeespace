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
      credit_ledger: {
        Row: {
          amount: number;
          booking_id: string | null;
          created_at: string;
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
        };
        ComputedFields: never;
        Insert: {
          fy: string;
          last_no?: number;
          org_id: string;
        };
        Update: {
          fy?: string;
          last_no?: number;
          org_id?: string;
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
          credits_drawing_board: number;
          credits_launchpad: number;
          credits_liftoff: number;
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
          credits_drawing_board?: number;
          credits_launchpad?: number;
          credits_liftoff?: number;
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
          credits_drawing_board?: number;
          credits_launchpad?: number;
          credits_liftoff?: number;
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
          slug?: string;
          state?: string | null;
          tagline?: string | null;
          updated_at?: string;
          website?: string | null;
        };
        Relationships: [];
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
          photo_urls: string[];
          property_id: string;
          requires_approval: boolean;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          capacity: number;
          category: Database["public"]["Enums"]["space_category"];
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
          photo_urls?: string[];
          property_id: string;
          requires_approval?: boolean;
          updated_at?: string;
        };
        Update: {
          capacity?: number;
          category?: Database["public"]["Enums"]["space_category"];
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
          photo_urls?: string[];
          property_id?: string;
          requires_approval?: boolean;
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
      startups: {
        Row: {
          billing_address: string | null;
          billing_email: string | null;
          cabin_assigned: string | null;
          contract_end: string;
          contract_start: string;
          created_at: string;
          credits_auto: boolean;
          gstin: string | null;
          id: string;
          legal_name: string | null;
          monthly_credits: number;
          name: string;
          org_id: string;
          state: string | null;
          tenant_code: string | null;
          tier: Database["public"]["Enums"]["incubation_tier"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          billing_address?: string | null;
          billing_email?: string | null;
          cabin_assigned?: string | null;
          contract_end: string;
          contract_start: string;
          created_at?: string;
          credits_auto?: boolean;
          gstin?: string | null;
          id?: string;
          legal_name?: string | null;
          monthly_credits: number;
          name: string;
          org_id: string;
          state?: string | null;
          tenant_code?: string | null;
          tier?: Database["public"]["Enums"]["incubation_tier"];
          updated_at?: string;
        };
        Update: {
          billing_address?: string | null;
          billing_email?: string | null;
          cabin_assigned?: string | null;
          contract_end?: string;
          contract_start?: string;
          created_at?: string;
          credits_auto?: boolean;
          gstin?: string | null;
          id?: string;
          legal_name?: string | null;
          monthly_credits?: number;
          name?: string;
          org_id?: string;
          state?: string | null;
          tenant_code?: string | null;
          tier?: Database["public"]["Enums"]["incubation_tier"];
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
      startup_month_credits: { Args: { p_month: string; p_startup_id: string }; Returns: number };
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
