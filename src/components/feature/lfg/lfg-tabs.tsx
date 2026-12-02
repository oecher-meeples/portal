"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type LfgTab = "gesuche" | "wunsch";

export function parseLfgTab(value: string | string[] | undefined): LfgTab {
  return value === "wunsch" ? "wunsch" : "gesuche";
}

/** Tab-Leiste von `/lfg` (#929): „Gesuche“ (Standard) und „Das möchten andere
 * spielen“. Der Tab steht in der URL (`?tab=wunsch`) — wie bei
 * `/erklaerbaeren`; `children` ist der Inhalt des aktiven Tabs. */
export function LfgTabs({
  tab,
  children,
}: {
  tab: LfgTab;
  children: ReactNode;
}) {
  const router = useRouter();

  return (
    <Tabs
      value={tab}
      onValueChange={(value) =>
        router.push(value === "wunsch" ? "/lfg?tab=wunsch" : "/lfg")
      }
    >
      <TabsList>
        <TabsTrigger value="gesuche">Gesuche</TabsTrigger>
        <TabsTrigger value="wunsch">Das möchten andere spielen</TabsTrigger>
      </TabsList>
      <TabsContent value={tab} className="pt-2">
        {children}
      </TabsContent>
    </Tabs>
  );
}
