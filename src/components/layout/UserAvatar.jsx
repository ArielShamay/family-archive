import { cn } from "@/lib/utils";

export default function UserAvatar({ user, url, className }) {
  const name = user?.display_name || user?.full_name || user?.email || "";
  const src = url || user?.avatar_url;
  return (
    <span className={cn("inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-accent text-accent-foreground font-bold", className)}>
      {src ? <img src={src} alt={name} className="h-full w-full object-cover" /> : (name.trim()[0] || "?").toUpperCase()}
    </span>
  );
}