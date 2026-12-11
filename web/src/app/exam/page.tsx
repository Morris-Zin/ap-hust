import { Suspense } from "react";
import type { Metadata } from "next";
import { getDict } from "@/i18n";
import { ExamRunner, Skeleton } from "@/components/exam/ExamRunner";
import { StringsProvider } from "@/lib/exam/strings";

export const metadata: Metadata = { title: "IELTS", robots: { index: false } };

/** Full-screen exam. Content loads on the client (query params), so the HTML shell is tiny. */
export default function ExamPage() {
  return (
    <StringsProvider t={getDict("en").app} locale="en">
      <Suspense fallback={<Skeleton />}>
        <ExamRunner />
      </Suspense>
    </StringsProvider>
  );
}
