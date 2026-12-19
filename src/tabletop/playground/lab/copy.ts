/** Copies text to the clipboard; "manual" when the clipboard is missing or refuses (the caller then shows the text to copy by hand). */
export async function copyText(text: string): Promise<"copied" | "manual"> {
  try {
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    return "manual";
  }
}
