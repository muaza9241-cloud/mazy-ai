import { requireServerUser } from "@/lib/auth/session";
import { AppHeader } from "@/components/layout/AppHeader";

export const dynamic = "force-dynamic";

export default async function AuthenticatedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireServerUser();

  return (
    <div className="min-h-screen bg-[#070b14]">
      <AppHeader userName={user.name} userEmail={user.email} />
      <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
    </div>
  );
}
