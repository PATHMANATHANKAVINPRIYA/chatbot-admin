"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { DataTable } from "@/components/ui/data-table";
import { useToast } from "@/components/ui/toast";
import { StatusBadge } from "@/components/ui/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { addVendor, setVendorActive, setVendorBlocked, setVendorInactive, type ActionState } from "../actions";

export type VendorRow = {
  id: string;
  email: string | null;
  name: string | null;
  status: string | null;
  created_at: string | null;
  blocked_reason?: string | null;
};

const BLOCK_REASONS = [
  "Violation of terms",
  "Suspicious activity",
  "Payment issue",
  "Requested by admin",
  "Other",
];

export default function VendorsTable({ vendors }: { vendors: VendorRow[] }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState<ActionState, FormData>(addVendor, {});
  const [isPending, startTransition] = useTransition();
  const lastOk = useRef<string | undefined>(undefined);
  const [blockTarget, setBlockTarget] = useState<VendorRow | null>(null);
  const [blockReason, setBlockReason] = useState(BLOCK_REASONS[0]);
  const [blockNote, setBlockNote] = useState("");

  useEffect(() => {
    if (state.ok && state.ok !== lastOk.current) {
      lastOk.current = state.ok;
      toast(state.ok, "success");
      setOpen(false);
    }
    if (state.error) toast(state.error, "error");
  }, [state, toast]);

  function runAction(action: (fd: FormData) => Promise<void>, id: string, successMsg: string, extra?: Record<string, string>) {
    const fd = new FormData();
    fd.append("id", id);
    if (extra) for (const [k, v] of Object.entries(extra)) fd.append(k, v);
    startTransition(async () => {
      try {
        await action(fd);
        toast(successMsg, "success");
      } catch {
        toast("Action failed.", "error");
      }
    });
  }

  function confirmBlock() {
    if (!blockTarget) return;
    const reason = blockReason === "Other" ? (blockNote.trim() || "Other") : blockReason;
    runAction(setVendorBlocked, blockTarget.id, "Vendor blocked.", { reason });
    setBlockTarget(null);
    setBlockReason(BLOCK_REASONS[0]);
    setBlockNote("");
  }

  const columns: ColumnDef<VendorRow>[] = [
    { accessorKey: "name", header: "Name", cell: ({ row }) => <span className="font-medium">{row.original.name || "â€”"}</span> },
    { accessorKey: "email", header: "Email", cell: ({ row }) => <span className="text-muted-foreground">{row.original.email || "â€”"}</span> },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => (
        <div className="space-y-1">
          <StatusBadge status={row.original.status} />
          {(row.original.status || "").toLowerCase() === "blocked" && row.original.blocked_reason ? (
            <div className="max-w-[220px] text-xs text-red-600 dark:text-red-400">Reason: {row.original.blocked_reason}</div>
          ) : null}
        </div>
      ),
    },
    {
      accessorKey: "created_at",
      header: "Created",
      cell: ({ row }) => <span className="text-muted-foreground">{row.original.created_at ? new Date(row.original.created_at).toLocaleDateString() : "â€”"}</span>,
    },
    {
      id: "actions",
      header: () => <div className="text-right">Actions</div>,
      cell: ({ row }) => {
        const v = row.original;
        const status = (v.status || "active").toLowerCase();
        return (
          <div className="flex flex-wrap justify-end gap-2">
            {status !== "active" && (
              <button
                disabled={isPending}
                onClick={() => runAction(setVendorActive, v.id, status === "blocked" ? "Vendor unblocked." : "Vendor activated.")}
                className="rounded-md border border-border px-2.5 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-50"
              >
                {status === "blocked" ? "Unblock" : "Activate"}
              </button>
            )}
            {status === "active" && (
              <button
                disabled={isPending}
                onClick={() => runAction(setVendorInactive, v.id, "Vendor deactivated.")}
                className="rounded-md border border-border px-2.5 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-50"
              >
                Deactivate
              </button>
            )}
            {status !== "blocked" && (
              <button
                disabled={isPending}
                onClick={() => { setBlockTarget(v); setBlockReason(BLOCK_REASONS[0]); setBlockNote(""); }}
                className="rounded-md border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:hover:bg-red-950/30 disabled:opacity-50"
              >
                Block
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div className="text-sm text-muted-foreground">{vendors.length} vendor(s)</div>
        <button
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-95"
        >
          <Plus className="size-4" />
          Add vendor
        </button>
      </div>

      <DataTable columns={columns} data={vendors} emptyMessage="No vendors yet." />

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => !pending && setOpen(false)} />
          <div className="relative z-10 w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-xl">
            <div className="mb-4">
              <h2 className="text-lg font-semibold">Add vendor</h2>
              <p className="mt-1 text-sm text-muted-foreground">Create vendor login credentials. Status will be active.</p>
            </div>
            <form action={formAction} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium">Name</label>
                <input name="name" className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none ring-ring focus:ring-2" placeholder="Vendor name" />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Email</label>
                <input name="email" type="email" required className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none ring-ring focus:ring-2" placeholder="vendor@example.com" />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Password</label>
                <input name="password" type="password" required minLength={6} className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none ring-ring focus:ring-2" placeholder="Min 6 characters" />
              </div>

              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setOpen(false)} disabled={pending} className="rounded-lg border border-input bg-background px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50">
                  Cancel
                </button>
                <button type="submit" disabled={pending} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-95 disabled:opacity-50">
                  {pending ? "Adding..." : "Add vendor"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {blockTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => !isPending && setBlockTarget(null)} />
          <div className="relative z-10 w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-xl">
            <div className="mb-4">
              <h2 className="text-lg font-semibold">Block vendor</h2>
              <p className="mt-1 text-sm text-muted-foreground">Select a reason. This reason will be saved.</p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium">Reason</label>
                <select
                  value={blockReason}
                  onChange={(e) => setBlockReason(e.target.value)}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none ring-ring focus:ring-2"
                >
                  {BLOCK_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>

              {blockReason === "Other" && (
                <div>
                  <label className="mb-1 block text-sm font-medium">Custom reason</label>
                  <input
                    value={blockNote}
                    onChange={(e) => setBlockNote(e.target.value)}
                    className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none ring-ring focus:ring-2"
                    placeholder="Enter reason"
                    maxLength={200}
                  />
                </div>
              )}

              <Alert variant="destructive">
                <AlertTitle>Block reason</AlertTitle>
                <AlertDescription>
                  {blockReason === "Other" ? (blockNote.trim() || "Please enter a custom reason.") : blockReason}
                </AlertDescription>
              </Alert>

              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setBlockTarget(null)} disabled={isPending} className="rounded-lg border border-input bg-background px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50">Cancel</button>
                <button type="button" onClick={confirmBlock} disabled={isPending || (blockReason === "Other" && !blockNote.trim())} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50">{isPending ? "Blocking..." : "Block vendor"}</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}




