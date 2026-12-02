import { Button } from "@/components/ui/button";

export default function EmptyState({ icon: Icon, title, text, actionLabel, actionIcon: ActionIcon, onAction }) {
  return (
    <div className="flex flex-col items-center text-center py-16 px-6 rounded-lg border border-dashed bg-card">
      {Icon && (
        <span className="h-16 w-16 rounded-full bg-accent text-accent-foreground flex items-center justify-center mb-4">
          <Icon className="h-8 w-8" />
        </span>
      )}
      <h2 className="font-heading font-bold text-[22px]">{title}</h2>
      {text && <p className="text-muted-foreground mt-1 max-w-md">{text}</p>}
      {actionLabel && (
        <Button onClick={onAction} className="mt-6 h-12 px-6 text-[17px] rounded-md [&_svg]:size-5">
          {ActionIcon && <ActionIcon />}
          {actionLabel}
        </Button>
      )}
    </div>
  );
}