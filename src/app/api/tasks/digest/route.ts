import { handleDigestTask } from "@/features/tasks/digest";
import { notifyAdmin } from "@/features/notifications/notify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Cloud Scheduler (daily morning): "בוקר טוב תמרה" summary of today's studio state. */
export async function POST(request: Request) {
  return handleDigestTask(request, {
    onNotify: async (summary) => {
      await notifyAdmin({
        kind: "digest",
        title: summary.title,
        body: `פניות חדשות: ${summary.pendingInquiries.newCount} · הזמנות פעילות: ${summary.orders.totalActive} · מסירות השבוע: ${summary.upcomingDeliveries.count}.`,
        url: "/admin",
      });
    },
  });
}
