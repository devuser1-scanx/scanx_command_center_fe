// app/(dashboard)/(workspace)/messages/page.tsx

import { Suspense } from "react";

import { MessagesView } from "@/features/messages/messages-view";

export default function MessagesPage() {
  // MessagesView reads ?conversation= with useSearchParams, which needs a
  // Suspense boundary.
  return (
    <Suspense fallback={null}>
      <MessagesView />
    </Suspense>
  );
}