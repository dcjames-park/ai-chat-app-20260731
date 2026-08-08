export function toEmailGreeting(email: string): string {
  const local = email.split("@")[0]?.trim();
  if (!local) return "사용자 님";
  return `${local} 님`;
}
