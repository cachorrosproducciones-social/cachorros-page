
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "acceptances": {
                  Row: {
                    "accepted_at": string,"id": number,"kind": Database["public"]['Enums']["legal_kind"],"user_id": string,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string,"id"?: never,"kind": Database["public"]['Enums']["legal_kind"],"user_id": string,"version": string
                  }
                  Update: {
                    "accepted_at"?: string,"id"?: never,"kind"?: Database["public"]['Enums']["legal_kind"],"user_id"?: string,"version"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "acceptances_kind_version_fkey"
      columns: ["kind","version"]
isOneToOne: false
      referencedRelation: "legal_documents"
      referencedColumns: ["kind","version"]
    }
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor": string | null,"at": string,"detail": NonNullable<Json>,"entity": string,"entity_id": string | null,"id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor"?: string | null,"at"?: string,"detail"?: NonNullable<Json>,"entity": string,"entity_id"?: string | null,"id"?: never
                  }
                  Update: {
                    "action"?: string,"actor"?: string | null,"at"?: string,"detail"?: NonNullable<Json>,"entity"?: string,"entity_id"?: string | null,"id"?: never
                  }
                  Relationships: [
                    
                  ]
                },"drive_connection": {
                  Row: {
                    "account_email": string | null,"connected_at": string,"connected_by": string,"id": boolean,"refresh_token_enc": string,"root_folder_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_email"?: string | null,"connected_at"?: string,"connected_by": string,"id"?: boolean,"refresh_token_enc": string,"root_folder_id": string
                  }
                  Update: {
                    "account_email"?: string | null,"connected_at"?: string,"connected_by"?: string,"id"?: boolean,"refresh_token_enc"?: string,"root_folder_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"email_outbox": {
                  Row: {
                    "attempts": number,"created_at": string,"dedupe_key": string,"id": string,"last_error": string | null,"next_attempt_at": string,"payload": NonNullable<Json>,"sent_at": string | null,"status": string,"template": string,"to_email": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"created_at"?: string,"dedupe_key": string,"id"?: string,"last_error"?: string | null,"next_attempt_at"?: string,"payload"?: NonNullable<Json>,"sent_at"?: string | null,"status"?: string,"template": string,"to_email": string
                  }
                  Update: {
                    "attempts"?: number,"created_at"?: string,"dedupe_key"?: string,"id"?: string,"last_error"?: string | null,"next_attempt_at"?: string,"payload"?: NonNullable<Json>,"sent_at"?: string | null,"status"?: string,"template"?: string,"to_email"?: string
                  }
                  Relationships: [
                    
                  ]
                },"events": {
                  Row: {
                    "capacity": number | null,"code": string,"cover_alt": string | null,"cover_path": string | null,"created_at": string,"id": string,"sales_paused": boolean,"slug": string,"starts_at": string,"status": Database["public"]['Enums']["event_status"],"summary": string,"title": string,"updated_at": string,"venue_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "capacity"?: number | null,"code"?: string,"cover_alt"?: string | null,"cover_path"?: string | null,"created_at"?: string,"id"?: string,"sales_paused"?: boolean,"slug": string,"starts_at": string,"status"?: Database["public"]['Enums']["event_status"],"summary"?: string,"title": string,"updated_at"?: string,"venue_id": string
                  }
                  Update: {
                    "capacity"?: number | null,"code"?: string,"cover_alt"?: string | null,"cover_path"?: string | null,"created_at"?: string,"id"?: string,"sales_paused"?: boolean,"slug"?: string,"starts_at"?: string,"status"?: Database["public"]['Enums']["event_status"],"summary"?: string,"title"?: string,"updated_at"?: string,"venue_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "events_venue_id_fkey"
      columns: ["venue_id"]
isOneToOne: false
      referencedRelation: "venues"
      referencedColumns: ["id"]
    }
                  ]
                },"gallery_items": {
                  Row: {
                    "alt": string | null,"created_at": string,"event_id": string | null,"height": number,"id": string,"kind": string,"path": string,"position": number,"poster_path": string | null,"uploaded_by": string | null,"width": number
                  }
                  ComputedFields: never
                  Insert: {
                    "alt"?: string | null,"created_at"?: string,"event_id"?: string | null,"height": number,"id"?: string,"kind": string,"path": string,"position": number,"poster_path"?: string | null,"uploaded_by"?: string | null,"width": number
                  }
                  Update: {
                    "alt"?: string | null,"created_at"?: string,"event_id"?: string | null,"height"?: number,"id"?: string,"kind"?: string,"path"?: string,"position"?: number,"poster_path"?: string | null,"uploaded_by"?: string | null,"width"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "gallery_items_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "agenda"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "gallery_items_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    }
                  ]
                },"hero_slides": {
                  Row: {
                    "alt": string,"image_path": string,"position": number,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "alt": string,"image_path": string,"position": number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "alt"?: string,"image_path"?: string,"position"?: number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"legal_documents": {
                  Row: {
                    "kind": Database["public"]['Enums']["legal_kind"],"published_at": string,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "kind": Database["public"]['Enums']["legal_kind"],"published_at"?: string,"version": string
                  }
                  Update: {
                    "kind"?: Database["public"]['Enums']["legal_kind"],"published_at"?: string,"version"?: string
                  }
                  Relationships: [
                    
                  ]
                },"order_items": {
                  Row: {
                    "batch_id": string,"id": string,"order_id": string,"quantity": number,"unit_price_cents": number
                  }
                  ComputedFields: never
                  Insert: {
                    "batch_id": string,"id"?: string,"order_id": string,"quantity": number,"unit_price_cents": number
                  }
                  Update: {
                    "batch_id"?: string,"id"?: string,"order_id"?: string,"quantity"?: number,"unit_price_cents"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_items_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "ticket_batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_items_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"orders": {
                  Row: {
                    "code": string,"created_at": string,"currency": string,"event_id": string,"expires_at": string,"id": string,"idempotency_key": string,"late": boolean,"status": Database["public"]['Enums']["order_status"],"total_cents": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code"?: string,"created_at"?: string,"currency"?: string,"event_id": string,"expires_at": string,"id"?: string,"idempotency_key": string,"late"?: boolean,"status"?: Database["public"]['Enums']["order_status"],"total_cents": number,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"currency"?: string,"event_id"?: string,"expires_at"?: string,"id"?: string,"idempotency_key"?: string,"late"?: boolean,"status"?: Database["public"]['Enums']["order_status"],"total_cents"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "orders_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "agenda"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    }
                  ]
                },"payment_checks": {
                  Row: {
                    "attempts": number,"candidates": NonNullable<Json>,"created_at": string,"deadline_at": string,"last_checked_at": string | null,"operation_ids": (string)[],"order_id": string,"proof_deadline_at": string | null,"reason": string | null,"receipt_amount_cents": number | null,"receipt_date": string | null,"source": string,"state": string,"updated_at": string,"would_confirm": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"candidates"?: NonNullable<Json>,"created_at"?: string,"deadline_at": string,"last_checked_at"?: string | null,"operation_ids"?: (string)[],"order_id": string,"proof_deadline_at"?: string | null,"reason"?: string | null,"receipt_amount_cents"?: number | null,"receipt_date"?: string | null,"source"?: string,"state": string,"updated_at"?: string,"would_confirm"?: string | null
                  }
                  Update: {
                    "attempts"?: number,"candidates"?: NonNullable<Json>,"created_at"?: string,"deadline_at"?: string,"last_checked_at"?: string | null,"operation_ids"?: (string)[],"order_id"?: string,"proof_deadline_at"?: string | null,"reason"?: string | null,"receipt_amount_cents"?: number | null,"receipt_date"?: string | null,"source"?: string,"state"?: string,"updated_at"?: string,"would_confirm"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "payment_checks_order_id_fkey"
      columns: ["order_id"]
isOneToOne: true
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"payment_movements": {
                  Row: {
                    "amount_cents": number,"created_at": string,"created_by": string | null,"currency": string,"external_id": string,"id": string,"order_id": string,"provider": string,"settled_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"created_at"?: string,"created_by"?: string | null,"currency"?: string,"external_id": string,"id"?: string,"order_id": string,"provider"?: string,"settled_at": string
                  }
                  Update: {
                    "amount_cents"?: number,"created_at"?: string,"created_by"?: string | null,"currency"?: string,"external_id"?: string,"id"?: string,"order_id"?: string,"provider"?: string,"settled_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payment_movements_order_id_fkey"
      columns: ["order_id"]
isOneToOne: true
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"payment_proofs": {
                  Row: {
                    "created_at": string,"declared_at": string | null,"id": string,"mime_type": string,"operation_id": string | null,"order_id": string,"size_bytes": number,"storage_path": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"declared_at"?: string | null,"id"?: string,"mime_type": string,"operation_id"?: string | null,"order_id": string,"size_bytes": number,"storage_path": string
                  }
                  Update: {
                    "created_at"?: string,"declared_at"?: string | null,"id"?: string,"mime_type"?: string,"operation_id"?: string | null,"order_id"?: string,"size_bytes"?: number,"storage_path"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payment_proofs_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"full_name": string,"id": string,"phone": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"full_name": string,"id": string,"phone"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"full_name"?: string,"id"?: string,"phone"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"rate_limits": {
                  Row: {
                    "hits": number,"key": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "hits"?: number,"key": string,"window_start"?: string
                  }
                  Update: {
                    "hits"?: number,"key"?: string,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"reconciliations": {
                  Row: {
                    "decided_at": string,"decided_by": string | null,"decision": string,"id": string,"movement_id": string | null,"order_id": string,"reason": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "decided_at"?: string,"decided_by"?: string | null,"decision": string,"id"?: string,"movement_id"?: string | null,"order_id": string,"reason"?: string | null
                  }
                  Update: {
                    "decided_at"?: string,"decided_by"?: string | null,"decision"?: string,"id"?: string,"movement_id"?: string | null,"order_id"?: string,"reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "reconciliations_movement_id_fkey"
      columns: ["movement_id"]
isOneToOne: false
      referencedRelation: "payment_movements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reconciliations_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"regret_requests": {
                  Row: {
                    "created_at": string,"detail": string | null,"handled_at": string | null,"handled_by": string | null,"id": string,"reference": string,"resolution": string | null,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"detail"?: string | null,"handled_at"?: string | null,"handled_by"?: string | null,"id"?: string,"reference": string,"resolution"?: string | null,"status"?: string
                  }
                  Update: {
                    "created_at"?: string,"detail"?: string | null,"handled_at"?: string | null,"handled_by"?: string | null,"id"?: string,"reference"?: string,"resolution"?: string | null,"status"?: string
                  }
                  Relationships: [
                    
                  ]
                },"scans": {
                  Row: {
                    "event_id": string,"id": number,"operator_id": string | null,"result": Database["public"]['Enums']["scan_result"],"scanned_at": string,"station_username": string | null,"ticket_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "event_id": string,"id"?: never,"operator_id"?: string | null,"result": Database["public"]['Enums']["scan_result"],"scanned_at"?: string,"station_username"?: string | null,"ticket_id"?: string | null
                  }
                  Update: {
                    "event_id"?: string,"id"?: never,"operator_id"?: string | null,"result"?: Database["public"]['Enums']["scan_result"],"scanned_at"?: string,"station_username"?: string | null,"ticket_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "scans_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "agenda"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "scans_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "scans_ticket_id_fkey"
      columns: ["ticket_id"]
isOneToOne: false
      referencedRelation: "tickets"
      referencedColumns: ["id"]
    }
                  ]
                },"site_media": {
                  Row: {
                    "alt": string,"created_at": string,"id": string,"mime_type": string,"path": string,"size_bytes": number,"uploaded_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "alt": string,"created_at"?: string,"id"?: string,"mime_type": string,"path": string,"size_bytes": number,"uploaded_by"?: string | null
                  }
                  Update: {
                    "alt"?: string,"created_at"?: string,"id"?: string,"mime_type"?: string,"path"?: string,"size_bytes"?: number,"uploaded_by"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"site_settings": {
                  Row: {
                    "accent_color": string | null,"accent_opacity": number,"contact_address": string | null,"contact_email": string | null,"contact_phone": string | null,"facebook_url": string | null,"footer_tagline": string,"hero_alt": string,"hero_image": string,"hero_subtitle": string,"hero_title": string,"hero_video_id": string | null,"id": boolean,"instagram_url": string | null,"theme": string,"tiktok_url": string | null,"updated_at": string,"updated_by": string | null,"whatsapp_message": string,"whatsapp_number": string,"youtube_url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "accent_color"?: string | null,"accent_opacity"?: number,"contact_address"?: string | null,"contact_email"?: string | null,"contact_phone"?: string | null,"facebook_url"?: string | null,"footer_tagline"?: string,"hero_alt"?: string,"hero_image"?: string,"hero_subtitle"?: string,"hero_title"?: string,"hero_video_id"?: string | null,"id"?: boolean,"instagram_url"?: string | null,"theme"?: string,"tiktok_url"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"whatsapp_message"?: string,"whatsapp_number"?: string,"youtube_url"?: string | null
                  }
                  Update: {
                    "accent_color"?: string | null,"accent_opacity"?: number,"contact_address"?: string | null,"contact_email"?: string | null,"contact_phone"?: string | null,"facebook_url"?: string | null,"footer_tagline"?: string,"hero_alt"?: string,"hero_image"?: string,"hero_subtitle"?: string,"hero_title"?: string,"hero_video_id"?: string | null,"id"?: boolean,"instagram_url"?: string | null,"theme"?: string,"tiktok_url"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"whatsapp_message"?: string,"whatsapp_number"?: string,"youtube_url"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"sponsors": {
                  Row: {
                    "created_at": string,"id": string,"image_path": string | null,"name": string | null,"position": number,"show_name": boolean,"updated_at": string,"updated_by": string | null,"url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"image_path"?: string | null,"name"?: string | null,"position": number,"show_name"?: boolean,"updated_at"?: string,"updated_by"?: string | null,"url"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"image_path"?: string | null,"name"?: string | null,"position"?: number,"show_name"?: boolean,"updated_at"?: string,"updated_by"?: string | null,"url"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"staff_roles": {
                  Row: {
                    "created_at": string,"event_id": string | null,"id": number,"role": Database["public"]['Enums']["staff_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"event_id"?: string | null,"id"?: never,"role": Database["public"]['Enums']["staff_role"],"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"event_id"?: string | null,"id"?: never,"role"?: Database["public"]['Enums']["staff_role"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_roles_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "agenda"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "staff_roles_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    }
                  ]
                },"ticket_batches": {
                  Row: {
                    "currency": string,"id": string,"name": string,"price_cents": number,"quota": number,"sales_end": string | null,"sales_start": string | null,"ticket_type_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "currency"?: string,"id"?: string,"name": string,"price_cents": number,"quota": number,"sales_end"?: string | null,"sales_start"?: string | null,"ticket_type_id": string
                  }
                  Update: {
                    "currency"?: string,"id"?: string,"name"?: string,"price_cents"?: number,"quota"?: number,"sales_end"?: string | null,"sales_start"?: string | null,"ticket_type_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ticket_batches_ticket_type_id_fkey"
      columns: ["ticket_type_id"]
isOneToOne: false
      referencedRelation: "ticket_types"
      referencedColumns: ["id"]
    }
                  ]
                },"ticket_types": {
                  Row: {
                    "description": string,"event_id": string,"id": string,"name": string,"position": number
                  }
                  ComputedFields: never
                  Insert: {
                    "description"?: string,"event_id": string,"id"?: string,"name": string,"position"?: number
                  }
                  Update: {
                    "description"?: string,"event_id"?: string,"id"?: string,"name"?: string,"position"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "ticket_types_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "agenda"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ticket_types_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    }
                  ]
                },"tickets": {
                  Row: {
                    "batch_id": string,"code": string,"event_id": string,"holder_id": string,"id": string,"issued_at": string,"order_id": string,"seq": number,"status": Database["public"]['Enums']["ticket_status"],"void_reason": string | null,"voided_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "batch_id": string,"code"?: string,"event_id": string,"holder_id": string,"id"?: string,"issued_at"?: string,"order_id": string,"seq": number,"status"?: Database["public"]['Enums']["ticket_status"],"void_reason"?: string | null,"voided_at"?: string | null
                  }
                  Update: {
                    "batch_id"?: string,"code"?: string,"event_id"?: string,"holder_id"?: string,"id"?: string,"issued_at"?: string,"order_id"?: string,"seq"?: number,"status"?: Database["public"]['Enums']["ticket_status"],"void_reason"?: string | null,"voided_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "tickets_batch_id_fkey"
      columns: ["batch_id"]
isOneToOne: false
      referencedRelation: "ticket_batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tickets_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "agenda"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tickets_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tickets_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"venues": {
                  Row: {
                    "address": string | null,"city": string,"created_at": string,"id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"city": string,"created_at"?: string,"id"?: string,"name": string
                  }
                  Update: {
                    "address"?: string | null,"city"?: string,"created_at"?: string,"id"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "agenda": {
                  Row: {
                    "cover_alt": string | null,"cover_path": string | null,"id": string,"price_cents": number | null,"sale_status": string | null,"sales_opens_at": string | null,"sales_paused": boolean,"slug": string,"starts_at": string,"status": Database["public"]['Enums']["event_status"],"summary": string,"title": string,"venue_city": string,"venue_name": string
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "accept_current_legal":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"admin_add_gallery_item":
{ Args: { "p_alt": string,"p_event": string,"p_height": number,"p_kind": string,"p_path": string,"p_poster": string,"p_width": number }; Returns: string
                           },
"admin_add_sponsor":
{ Args: { "p_name": string,"p_path": string,"p_show_name": boolean,"p_url": string }; Returns: string
                           },
"admin_delete_media":
{ Args: { "p_id": string }; Returns: string
                           },
"admin_event_capacity":
{ Args: { "p_events"?: (string)[] }; Returns: {
              "event_id": string,"held": number,"quota": number
            }[]
                           },
"admin_list_users":
{ Args: { "p_limit"?: number,"p_offset"?: number,"p_search"?: string }; Returns: {
              "created_at": string,"email": string,"email_confirmed": boolean,"full_name": string,"last_sign_in_at": string,"orders_count": number,"roles": Json,"spent_cents": number,"tickets_count": number,"total_count": number,"user_id": string
            }[]
                           },
"admin_move_gallery_item":
{ Args: { "p_delta": number,"p_id": string }; Returns: undefined
                           },
"admin_move_hero_slide":
{ Args: { "p_delta": number,"p_position": number }; Returns: undefined
                           },
"admin_move_sponsor":
{ Args: { "p_delta": number,"p_id": string }; Returns: undefined
                           },
"admin_overview":
{ Args: Record<PropertyKey, never>; Returns: {
              "orders_confirmed": number,"orders_in_review": number,"revenue_cents": number,"staff_count": number,"tickets_active": number,"tickets_entered": number,"users_count": number
            }[]
                           },
"admin_register_media":
{ Args: { "p_alt": string,"p_mime_type": string,"p_path": string,"p_size_bytes": number }; Returns: string
                           },
"admin_remove_gallery_item":
{ Args: { "p_id": string }; Returns: (string)[]
                           },
"admin_remove_hero_slide":
{ Args: { "p_position": number }; Returns: string
                           },
"admin_remove_sponsor":
{ Args: { "p_id": string }; Returns: string
                           },
"admin_set_hero_slide":
{ Args: { "p_alt": string,"p_path": string,"p_position": number }; Returns: string
                           },
"admin_set_hero_slide_alt":
{ Args: { "p_alt": string,"p_position": number }; Returns: undefined
                           },
"admin_set_hero_video":
{ Args: { "p_id": string }; Returns: string
                           },
"admin_set_staff_role":
{ Args: { "p_event": string,"p_grant": boolean,"p_role": Database["public"]['Enums']["staff_role"],"p_user": string }; Returns: undefined
                           },
"admin_sold_tickets":
{ Args: { "p_event"?: string,"p_limit"?: number,"p_offset"?: number,"p_search"?: string,"p_status"?: string }; Returns: {
              "batch_name": string,"code_tail": string,"entered_at": string,"event_id": string,"event_title": string,"holder_email": string,"holder_id": string,"holder_name": string,"issued_at": string,"order_code": string,"order_id": string,"price_cents": number,"seq": number,"status": string,"ticket_id": string,"total_count": number,"type_name": string,"voided_at": string
            }[]
                           },
"admin_update_gallery_item":
{ Args: { "p_alt": string,"p_event": string,"p_id": string }; Returns: undefined
                           },
"admin_update_sponsor":
{ Args: { "p_id": string,"p_name": string,"p_path"?: string,"p_remove_image"?: boolean,"p_show_name": boolean,"p_url": string }; Returns: string
                           },
"attach_payment_proof":
{ Args: { "p_declared_at"?: string,"p_mime_type": string,"p_operation_id"?: string,"p_order_id": string,"p_size_bytes": number,"p_storage_path": string }; Returns: Database["public"]['Enums']["order_status"]
                           },
"auto_confirm_order":
{ Args: { "p_amount_cents": number,"p_external_id": string,"p_order_id": string,"p_settled_at": string }; Returns: Database["public"]['Enums']["order_status"]
                           },
"batch_available":
{ Args: { "p_batch": string }; Returns: number
                           },
"cancel_my_order":
{ Args: { "p_order_id": string }; Returns: Database["public"]['Enums']["order_status"]
                           },
"my_ticket_entries":
{ Args: never; Returns: {
              "entered_at": string,"ticket_id": string
            }[]
                           },
"claim_emails":
{ Args: { "p_limit"?: number }; Returns: {
              "attempts": number,
"created_at": string,
"dedupe_key": string,
"id": string,
"last_error": string | null,
"next_attempt_at": string,
"payload": NonNullable<Json>,
"sent_at": string | null,
"status": string,
"template": string,
"to_email": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "email_outbox"
        isOneToOne: false
        isSetofReturn: true
      } },
"claim_stale_proofs":
{ Args: { "p_days": number,"p_limit"?: number }; Returns: {
              "proof_id": string,"storage_path": string
            }[]
                           },
"close_door_station":
{ Args: { "p_token_hash": string }; Returns: undefined
                           },
"conciliation_queue":
{ Args: Record<PropertyKey, never>; Returns: {
              "buyer_name": string,"code": string,"created_at": string,"declared_at": string,"event_title": string,"has_proof": boolean,"last_reason": string,"late": boolean,"operation_id": string,"order_id": string,"quantity": number,"status": Database["public"]['Enums']["order_status"],"total_cents": number
            }[]
                           },
"configure_door_station":
{ Args: { "p_event_id"?: string,"p_password_hash"?: string }; Returns: undefined
                           },
"current_legal_version":
{ Args: { "p_kind": Database["public"]['Enums']["legal_kind"] }; Returns: string
                           },
"delete_stale_proof":
{ Args: { "p_proof_id": string }; Returns: undefined
                           },
"door_attendees":
{ Args: { "p_event_id": string,"p_limit"?: number,"p_offset"?: number,"p_search"?: string,"p_state"?: string }; Returns: {
              "entered_at": string,"holder_name": string,"order_code": string,"seq": number,"ticket_status": string,"total": number,"total_count": number,"type_name": string
            }[]
                           },
"door_station_assignment":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"door_station_password":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"door_stats":
{ Args: { "p_event_id": string }; Returns: {
              "entered_n": number,"total_n": number
            }[]
                           },
"drive_log":
{ Args: { "p_action": string,"p_actor": string,"p_detail"?: Json }; Returns: undefined
                           },
"expire_stale_orders":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"finish_email":
{ Args: { "p_error"?: string,"p_id": string,"p_ok": boolean }; Returns: undefined
                           },
"has_current_acceptance":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"open_door_station":
{ Args: { "p_password_hash": string,"p_token_hash": string }; Returns: boolean
                           },
"purge_rate_limits":
{ Args: { "p_older_than_seconds"?: number }; Returns: number
                           },
"rate_limit_hit":
{ Args: { "p_key": string,"p_limit": number,"p_window_seconds": number }; Returns: boolean
                           },
"read_door_station":
{ Args: { "p_token_hash": string }; Returns: {
              "code": string,"entered_n": number,"id": string,"starts_at": string,"title": string,"total_n": number
            }[]
                           },
"reconcile_order":
{ Args: { "p_amount_cents"?: number,"p_decision": string,"p_external_id"?: string,"p_order_id": string,"p_reason"?: string,"p_settled_at"?: string }; Returns: Database["public"]['Enums']["order_status"]
                           },
"refund_order":
{ Args: { "p_order_id": string,"p_reason": string }; Returns: Database["public"]['Enums']["order_status"]
                           },
"reserve_tickets":
{ Args: { "p_event_id": string,"p_idempotency_key": string,"p_items": Json }; Returns: string
                           },
"scan_door_station":
{ Args: { "p_code": string,"p_event_id": string,"p_token_hash": string }; Returns: {
              "entered_n": number,"first_scanned_at": string,"outcome": Database["public"]['Enums']["scan_result"],"ticket_seq": number,"ticket_total": number,"total_n": number,"type_name": string
            }[]
                           },
"staff_orders":
{ Args: { "p_event"?: string,"p_from"?: string,"p_limit"?: number,"p_offset"?: number,"p_search"?: string,"p_section": string,"p_sort"?: string,"p_status"?: string,"p_to"?: string }; Returns: {
              "buyer_email": string,"buyer_name": string,"buyer_phone": string,"code": string,"confirmed_at": string,"created_at": string,"declared_at": string,"entered": number,"event_id": string,"event_title": string,"expires_at": string,"has_proof": boolean,"last_reason": string,"late": boolean,"movement_id": string,"operation_id": string,"order_id": string,"quantity": number,"status": string,"tickets": number,"total_cents": number,"total_count": number
            }[]
                           },
"staff_orders_counts":
{ Args: { "p_event"?: string,"p_from"?: string,"p_search"?: string,"p_to"?: string }; Returns: {
              "confirmados": number,"observados": number,"para_revisar": number,"pendientes": number,"reservados": number,"tardios": number
            }[]
                           },
"submit_payment_check":
{ Args: { "p_amount_cents"?: number,"p_operation_ids": (string)[],"p_order_id": string,"p_receipt_date"?: string,"p_source"?: string }; Returns: string
                           },
"submit_regret":
{ Args: { "p_detail"?: string,"p_reference": string }; Returns: string
                           },
"update_regret":
{ Args: { "p_id": string,"p_resolution"?: string,"p_status": string }; Returns: undefined
                           },
"update_site_settings":
{ Args: { "p_patch": Json }; Returns: undefined
                           },
"validate_ticket":
{ Args: { "p_code": string,"p_event_id": string }; Returns: {
              "first_scanned_at": string,"outcome": Database["public"]['Enums']["scan_result"],"ticket_seq": number,"ticket_total": number,"type_name": string
            }[]
                           }
          }
          Enums: {
            "event_status": "draft"|"published"|"cancelled"|"finished","legal_kind": "privacy"|"terms","order_status": "reservado"|"en_revision"|"confirmado"|"vencido"|"observado"|"rechazado"|"cancelado"|"devuelto","scan_result": "aceptado"|"ya_usado"|"invalido"|"anulado"|"evento_incorrecto","staff_role": "admin"|"payments"|"door","ticket_status": "activo"|"anulado"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "event_status": ["draft", "published", "cancelled", "finished"],"legal_kind": ["privacy", "terms"],"order_status": ["reservado", "en_revision", "confirmado", "vencido", "observado", "rechazado", "cancelado", "devuelto"],"scan_result": ["aceptado", "ya_usado", "invalido", "anulado", "evento_incorrecto"],"staff_role": ["admin", "payments", "door"],"ticket_status": ["activo", "anulado"]
          }
        }
} as const
