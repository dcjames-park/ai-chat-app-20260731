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
      admin_emails: {
        Row: {
          email: string;
        };
        Insert: {
          email: string;
        };
        Update: {
          email?: string;
        };
        Relationships: [];
      };
      chat_sessions: {
        Row: {
          id: string;
          title: string;
          updated_at: string;
          user_id: string | null;
        };
        Insert: {
          id: string;
          title?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          id?: string;
          title?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [];
      };
      chat_messages: {
        Row: {
          id: string;
          session_id: string;
          role: "user" | "assistant";
          content: string;
          status: "complete" | "streaming" | "error";
          created_at: string;
          images: Json | null;
        };
        Insert: {
          id: string;
          session_id: string;
          role: "user" | "assistant";
          content?: string;
          status?: "complete" | "streaming" | "error";
          created_at?: string;
          images?: Json | null;
        };
        Update: {
          id?: string;
          session_id?: string;
          role?: "user" | "assistant";
          content?: string;
          status?: "complete" | "streaming" | "error";
          created_at?: string;
          images?: Json | null;
        };
        Relationships: [
          {
            foreignKeyName: "chat_messages_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "chat_sessions";
            referencedColumns: ["id"];
          },
        ];
      };
      mcp_servers: {
        Row: {
          id: string;
          name: string;
          transport: "streamable-http" | "stdio";
          enabled: boolean;
          http: Json | null;
          stdio: Json | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          name: string;
          transport: "streamable-http" | "stdio";
          enabled?: boolean;
          http?: Json | null;
          stdio?: Json | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          transport?: "streamable-http" | "stdio";
          enabled?: boolean;
          http?: Json | null;
          stdio?: Json | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      is_admin: { Args: Record<string, never>; Returns: boolean };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
