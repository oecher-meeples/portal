import { PageHeading } from "@/components/ui/page-heading";
import { PageContainer } from "@/components/ui/page-container";
import { QuickActionCard } from "@/components/ui/quick-action-card";
import type { NavItem } from "@/lib/utils/nav-config";
import type { NavSubgroup } from "@/lib/utils/nav-groups";

/** Eltern-Seite einer Themengruppe im Admin-Menü (#802). */
export function AdminBereichView({
  subgroup,
  items,
}: {
  subgroup: NavSubgroup;
  items: NavItem[];
}) {
  return (
    <PageContainer className="gap-6">
      <PageHeading
        eyebrow="Administration"
        title={subgroup.label}
        description={subgroup.description}
      />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <QuickActionCard
            key={item.href}
            href={item.href}
            label={item.label}
            icon={item.icon}
            description={item.description}
          />
        ))}
      </div>
    </PageContainer>
  );
}
