export async function copyText(text: string): Promise<boolean> {
  const value = text.trimEnd();
  if (!value) return false;

  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    return false;
  }
}
