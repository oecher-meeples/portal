import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export type BankGrantLogRow = {
  id: string;
  at: string;
  permissions: string;
  grantedBy: string;
  roleName: string;
  /** `null`, wenn das Recht in die Rolle aufgenommen statt zugewiesen wurde. */
  target: string | null;
};

/** Protokoll der Vergaben von Bankrechten (#1066). */
export function BankGrantLogCard({ grants }: { grants: BankGrantLogRow[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Vergaben von Bankrechten</CardTitle>
        <CardDescription>
          Wer wann welches Bankrecht vergeben hat.
        </CardDescription>
      </CardHeader>
      {grants.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Noch keine Vergaben protokolliert.
        </p>
      ) : (
        <ul className="flex flex-col divide-y text-sm">
          {grants.map((grant) => (
            <li key={grant.id} className="flex flex-wrap gap-2 py-2">
              <span className="font-mono">{grant.at}</span>
              <span>{grant.permissions}</span>
              <span className="text-muted-foreground">
                durch {grant.grantedBy}
                {grant.target
                  ? ` · an ${grant.target} (Rolle ${grant.roleName})`
                  : ` · in die Rolle ${grant.roleName} aufgenommen`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
