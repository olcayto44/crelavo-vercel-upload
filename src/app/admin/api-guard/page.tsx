import { AdminApiGuardPanel } from "@/components/AdminApiGuardPanel";
import { AdminShell } from "@/components/AdminShell";

export default function AdminApiGuardPage() {
  return (
    <AdminShell
      title="API bütçe ve maliyet koruması"
      description="Üretim limitlerini, günlük kredi kullanımını ve limite yaklaşan hesapları izleyin."
    >
      <AdminApiGuardPanel />
    </AdminShell>
  );
}
