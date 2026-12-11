import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import ModelsManager, { type AiModelRow } from "./ModelsManager";

async function Loader() {
  await connection();
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (!userId) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role,status")
    .eq("id", userId)
    .maybeSingle();
  if ((profile?.role || "").toLowerCase() !== "admin") redirect("/login");

  const admin = createAdminClient();
  const { data: models } = await admin
    .from("ai_models")
    .select("id,name,provider,base_url,api_key,model_id,is_active,sort_order,created_at")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  return <ModelsManager models={(models as AiModelRow[]) || []} />;
}

export default function ModelsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">AI Models</h1>
        <p className="text-muted-foreground">Add AI models/providers. Vendors can select from active models.</p>
      </div>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading...</p>}>
        <Loader />
      </Suspense>
    </div>
  );
}

