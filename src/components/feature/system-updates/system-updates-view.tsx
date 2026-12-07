import { PageHeading } from "@/components/ui/page-heading";
import { PageContainer } from "@/components/ui/page-container";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MarkdownContent } from "@/components/ui/markdown-content";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDateMedium } from "@/lib/utils/format";
import type { SystemUpdate } from "@/lib/system-updates/releases";

const TECHNICAL_ONLY = "Nur technische Verbesserungen im Hintergrund.";

function Patchnotes({ update }: { update: SystemUpdate }) {
  return update.patchnotes ? (
    <MarkdownContent body={update.patchnotes} className="gap-2 text-sm" />
  ) : (
    <p className="text-muted-foreground text-sm">{TECHNICAL_ONLY}</p>
  );
}

/** `/system-updates` (#1117): was sich in welcher Version geändert hat. Die
 * Patchnotes stammen aus den GitHub Releases, siehe `patchnotes/README.md`. */
export function SystemUpdatesView({
  updates,
}: {
  updates: SystemUpdate[] | null;
}) {
  const latest = updates?.[0];

  return (
    <PageContainer className="gap-6">
      <PageHeading
        eyebrow="Mitgliederbereich"
        title="System-Updates"
        description="Was sich am Portal geändert hat, Version für Version."
      />
      {!updates ? (
        <p className="text-muted-foreground">
          Die Versionshinweise können gerade nicht geladen werden. Bitte
          versuche es später noch einmal.
        </p>
      ) : !latest ? (
        <p className="text-muted-foreground">
          Noch keine Version veröffentlicht.
        </p>
      ) : (
        <Tabs defaultValue="aktuell">
          <TabsList>
            <TabsTrigger value="aktuell">Aktuell</TabsTrigger>
            <TabsTrigger value="alle">Alle Versionen</TabsTrigger>
          </TabsList>
          <TabsContent value="aktuell" className="pt-2">
            <Card>
              <CardHeader>
                <CardTitle>
                  Version {latest.version}
                  <span className="text-muted-foreground ml-2 font-sans text-sm font-normal">
                    {formatDateMedium(latest.publishedAt)}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Patchnotes update={latest} />
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="alle" className="pt-2">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-28">Version</TableHead>
                  <TableHead className="w-32">Datum</TableHead>
                  <TableHead>Patchnotes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {updates.map((update) => (
                  <TableRow key={update.version} className="align-top">
                    <TableCell className="font-mono">
                      {update.version}
                    </TableCell>
                    <TableCell>
                      {formatDateMedium(update.publishedAt)}
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      <Patchnotes update={update} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TabsContent>
        </Tabs>
      )}
    </PageContainer>
  );
}
