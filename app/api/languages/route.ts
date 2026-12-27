import { getCachedPublicLanguages } from "@/lib/data/languages";

export async function GET() {
  const languages = await getCachedPublicLanguages();
  return Response.json({ success: true, data: languages });
}
