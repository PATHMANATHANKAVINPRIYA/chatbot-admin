type Status = "active" | "inactive" | "blocked" | string | null | undefined;

const STYLES: Record<string, string> = {
  active: "border-green-300 bg-green-100 text-green-700 dark:border-green-800 dark:bg-green-950/40 dark:text-green-300",
  inactive: "border-amber-300 bg-amber-100 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  blocked: "border-red-300 bg-red-100 text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300",
};

export function StatusBadge({ status }: { status: Status }) {
  const key = (status || "active").toLowerCase();
  const cls = STYLES[key] || "border-border bg-muted text-muted-foreground";
  return <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium capitalize ${cls}`}>{key}</span>;
}
