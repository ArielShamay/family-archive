import { Image } from "@/components/ui/image";
import { Button } from "@/components/ui/button";
import { SCENES } from "@/lib/scenery";

/** A warm, illustrated pause instead of an empty box. */
export default function EmptyState({ icon: Icon, title, text, actionLabel, actionIcon: ActionIcon, onAction, image = SCENES.waves }) {
  return (
    <div className="material relative overflow-hidden rounded-2xl p-6 text-center">
      <div className="relative mx-auto mb-4 h-36 w-full max-w-sm overflow-hidden rounded-xl">
        <Image src={image} alt="" fittingType="fill" className="h-full w-full opacity-90" />
        <div className="absolute inset-0 bg-gradient-to-t from-card via-card/30 to-transparent" />
      </div>
      {Icon && (
        <span className="relative z-10 mx-auto -mt-14 mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-secondary text-primary ring-4 ring-card">
          <Icon className="h-8 w-8" />
        </span>
      )}
      <h2 className="font-display text-[24px] font-semibold">{title}</h2>
      {text && <p className="mx-auto mt-1 max-w-md text-muted-foreground">{text}</p>}
      {actionLabel && (
        <Button onClick={onAction} className="mt-6 h-11 rounded-[10px] px-5 text-[17px] [&_svg]:size-5">
          {ActionIcon && <ActionIcon />}
          {actionLabel}
        </Button>
      )}
    </div>
  );
}