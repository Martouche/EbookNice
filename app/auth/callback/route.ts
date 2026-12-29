import { NextResponse, type NextRequest } from "next/server";
import { safeInternalPath } from "@/lib/safe-path";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeInternalPath(searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
    console.error("[auth] échange du code de connexion :", error.message);
  }

  return NextResponse.redirect(`${origin}/connexion?erreur=lien`);
}
