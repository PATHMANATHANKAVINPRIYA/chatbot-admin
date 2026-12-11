import AdminSidebar from "./AdminSidebar";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <AdminSidebar />
      <main className="p-4 md:ml-64 md:p-8">{children}</main>
    </div>
  );
}
