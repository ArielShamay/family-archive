import { UserX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/AuthContext";
import { AuthLayout } from "./AuthLayout";

// Signed in to Base44, but not a user of this app (invite-only apps).
export function UserNotRegistered() {
  const { logout } = useAuth();
  return (
    <AuthLayout icon={UserX} title="אין עדיין גישה" subtitle="הארכיון פתוח רק לבני משפחה שהוזמנו.">
      <p className="mb-6 text-center text-sm text-foreground">בקשו ממנהל הארכיון לשלוח לכם הזמנה, או היכנסו עם חשבון אחר.</p>
      <Button variant="outline" className="h-12 w-full font-medium" onClick={logout}>
        התנתקות
      </Button>
    </AuthLayout>
  );
}