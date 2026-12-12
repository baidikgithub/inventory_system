import type { Metadata } from "next";
import { AccountCard } from "@/components/auth/AccountCard";
import { MoreList } from "@/components/layout/MoreList";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: "More" };

/** iPhone "More" tab: account, then the sections that don't fit in the tab bar. */
export default function MorePage() {
  return (
    <>
      <PageHeader title="More" />
      <AccountCard variant="list" />
      <MoreList />
    </>
  );
}
