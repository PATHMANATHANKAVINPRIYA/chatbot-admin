import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import VendorsTable, { type VendorRow } from "./VendorsTable";

async function VendorsLoader() {
  await connection();

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role,status")
    .eq("id", userId)
    .maybeSingle();

  if ((profile?.role || "").toLowerCase() !== "admin") redirect("/login");

  const admin = createAdminClient();
  const { data: vendors } = await admin
    .from("vendors")
    .select("id,email,name,status,created_at,blocked_reason")
    .order("created_at", { ascending: false });

  return <VendorsTable vendors={(vendors as VendorRow[]) || []} />;
}

export default function VendorsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Vendors</h1>
        <p className="text-muted-foreground">Add vendors and manage their access.</p>
      </div>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading vendors...</p>}>
        <VendorsLoader />
      </Suspense>
    </div>
  );
}

