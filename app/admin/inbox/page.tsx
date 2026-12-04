import { MessageSquareText, MessagesSquare } from "lucide-react";

export default function InboxPage() {
  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-xl font-semibold text-(--admin-text)">Inbox</h1>
        <p className="mt-1 text-sm text-(--admin-muted)">
          Manage conversations with your customers.
        </p>
      </div>

      {/* Placeholder */}
      <div className="flex min-h-[420px] flex-col items-center justify-center rounded-xl border border-(--admin-border) bg-(--admin-surface) px-6 py-12 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#E6F0F5]">
          <MessagesSquare size={30} className="text-[#095E8E]" />
        </div>

        <h2 className="mt-5 text-lg font-semibold text-(--admin-text)">
          Customer messaging is coming soon
        </h2>

        <p className="mt-2 max-w-md text-sm leading-6 text-(--admin-muted)">
          You'll be able to communicate directly with customers about their
          orders, pickup details, and other questions right here.
        </p>

        <div className="mt-5 flex items-center gap-2 rounded-full bg-(--admin-hover) px-3 py-1.5 text-xs font-medium text-(--admin-muted)">
          <MessageSquareText size={14} />
          Messaging integration pending
        </div>
      </div>
    </div>
  );
}
