export interface ResourceMeter {
  id: string;
  label: string;
  used: number;
  limit: number;
  unit: string;
}

export interface ResourceGroup {
  id: "gemini" | "huggingface" | "mcp";
  title: string;
  meters: ResourceMeter[];
}

export interface ResourcesSummary {
  fetchedAt: string;
  groups: ResourceGroup[];
}
