import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ROLE_LABEL } from "@/lib/domain";
import type { Tables } from "@/types/database.types";
import { PersonAccessButton } from "./person-access-button";
import { PersonPasswordButton } from "./person-password-button";

type Person = Pick<Tables<"users">, "id" | "full_name" | "email" | "role" | "is_active">;

/** `canManage(person)` decides whether the access button shows for that row. */
export function PeopleTable({ people, canManage }: { people: Person[]; canManage: (p: Person) => boolean }) {
  if (people.length === 0) return <p className="px-5 pb-6 text-sm text-muted-foreground">No one here yet.</p>;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Role</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="w-0" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {people.map((p) => (
          <TableRow key={p.id} className={p.is_active ? undefined : "opacity-60"}>
            <TableCell>
              <div className="font-semibold">{p.full_name}</div>
              <div className="text-xs text-muted-foreground">{p.email}</div>
            </TableCell>
            <TableCell>
              <Badge variant={p.role === "FOUNDER" ? "accent" : "muted"}>{ROLE_LABEL[p.role]}</Badge>
            </TableCell>
            <TableCell>
              {p.is_active ? <Badge variant="success">Active</Badge> : <Badge variant="muted">Access off</Badge>}
            </TableCell>
            <TableCell className="text-right">
              {canManage(p) && (
                <div className="flex flex-wrap items-center justify-end gap-1">
                  {p.is_active && <PersonPasswordButton userId={p.id} name={p.full_name} />}
                  <PersonAccessButton userId={p.id} active={p.is_active} />
                </div>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
