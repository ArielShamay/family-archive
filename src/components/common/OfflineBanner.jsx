import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

// Shown only while the device is offline, so nobody wonders why an upload is stuck.
export default function OfflineBanner() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      role="status"
      className="fixed inset-x-0 bottom-[calc(var(--tabs-h)+8px)] z-40 mx-auto flex w-[calc(100%-2rem)] max-w-md items-center gap-2 rounded-md bg-foreground px-4 py-3 text-background shadow-float lg:bottom-6"
    >
      <WifiOff className="h-5 w-5 shrink-0" />
      <p className="text-[15px] leading-snug">אין חיבור - ההעלאה תמשיך כשהחיבור יחזור</p>
    </div>
  );
}