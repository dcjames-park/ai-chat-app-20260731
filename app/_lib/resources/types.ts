/** usage: 높을수록 위험(쿼터). availability: 높을수록 양호(연결 수). */
export type ResourceMeterPolarity = "usage" | "availability";

export interface ResourceMeter {
  id: string;
  label: string;
  used: number;
  limit: number;
  unit: string;
  polarity?: ResourceMeterPolarity;
}

export interface ResourceGroup {
  id: "gemini" | "huggingface" | "mcp" | "vercel";
  title: string;
  meters: ResourceMeter[];
}

export interface ResourcesSummary {
  fetchedAt: string;
  groups: ResourceGroup[];
}
