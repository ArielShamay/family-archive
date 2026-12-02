import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, Sparkles } from "lucide-react";
import AiReviewQueue from "@/components/ai/AiReviewQueue";

export const Route = createFileRoute("/_authed/review")({
  component: ReviewPage,
  head: () => ({ meta: [{ title: "תור אישורים · הארכיון המשפחתי" }] }),
});

function ReviewPage() {
  return (
    <div className="mx-auto max-w-3xl py-5 pb-12">
      <Link to="/" className="mb-2 inline-flex h-10 items-center gap-1 text-[15px] text-muted-foreground hover:text-foreground">
        <ChevronRight className="h-4 w-4" />
        חזרה לאלבומים
      </Link>
      <h1 className="flex items-center gap-2 font-heading text-[32px] font-bold">
        <Sparkles className="h-7 w-7 text-primary" />
        תור אישורים
      </h1>
      <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
        הצעות ה-AI מחכות כאן. שום דבר לא נכתב לתמונות עד שתאשרו, ואפשר לערוך לפני שמירה.
      </p>
      <div className="mt-5">
        <AiReviewQueue />
      </div>
    </div>
  );
}