import {cookies} from "next/headers";
import {notFound} from "next/navigation";
import {AdminShell} from "@/components/AdminShell";
import {ADMIN_SESSION_COOKIE,getAdminSessionPayload,getExpectedAdminEmail} from "@/lib/admin-session";
import {BusinessManagedAdmin} from "@/components/BusinessManagedAdmin";
import {BusinessRevisionAdmin} from "@/components/BusinessRevisionAdmin";
import {manualServiceEnabled} from "@/lib/business-manual-service";

export const metadata = {robots:{index:false,follow:false}};
export default async function BusinessAdmin() {
  const session=getAdminSessionPayload((await cookies()).get(ADMIN_SESSION_COOKIE)?.value);
  const owner=getExpectedAdminEmail();
  if (!owner || session?.email!==owner) notFound();
  return <AdminShell title="Crelavo Business" description="Sipariş, revizyon ve teslimat yönetimi">
    {manualServiceEnabled() ? <><BusinessManagedAdmin/><BusinessRevisionAdmin/></> :
      <p>Sipariş yönetimi bu ortamda etkin değil. Teklifler business@crelavo.com adresinden alınır.</p>}
  </AdminShell>;
}
