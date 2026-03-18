export default function stripHtml(input?: string | null) {
  if (!input) return "";
  return input.replace(/<[^>]*>/g, "");
}
