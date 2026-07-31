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
      chat_sessions: {
        Row: {
          id: string;
          title: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          title?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          updated_at?: string;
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
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
