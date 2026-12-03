import { handleRemindersTask } from "@/features/tasks/reminders";
import { notifyAdmin } from "@/features/notifications/notify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Cloud Scheduler (every 15 minutes): checks inquiries and orders due for reminders. */
export async function POST(request: Request) {
  return handleRemindersTask(request, {
    onNotify: async (summary) => {
      const total =
        summary.counts.unansweredInquiries +
        summary.counts.awaitingDesignApproval +
        summary.counts.approachingDelivery;
      if (total === 0) return;
      await notifyAdmin({
        kind: "reminder",
        title: "תזכורת מהסטודיו",
        body: `ממתינים לטיפול: ${summary.counts.unansweredInquiries} פניות, ${summary.counts.awaitingDesignApproval} אישורי עיצוב, ${summary.counts.approachingDelivery} מסירות קרובות.`,
        url: "/admin",
      });
    },
  });
}
