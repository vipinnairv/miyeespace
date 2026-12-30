import Link from "next/link";
import type { LedgerEntry } from "@/lib/ledger";
import { formatINR } from "@/lib/billing";
import { ddmmyyyy } from "@/lib/utils";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DeletePaymentButton } from "@/components/accounts/payment-form";

/** A startup's statement of account, oldest first. */
export function LedgerTable({ entries, canEdit }: { entries: LedgerEntry[]; canEdit: boolean }) {
  if (!entries.length) return <p className="px-5 pb-6 text-sm text-muted-foreground">No issued invoices or payments yet.</p>;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Date</TableHead>
          <TableHead>Particulars</TableHead>
          <TableHead className="text-right">Debit</TableHead>
          <TableHead className="text-right">Credit</TableHead>
          <TableHead className="text-right">Balance</TableHead>
          {canEdit && <TableHead className="w-0" />}
        </TableRow>
      </TableHeader>
      <TableBody>
        {entries.map((e) => (
          <TableRow key={e.id}>
            <TableCell className="whitespace-nowrap">{ddmmyyyy(e.date)}</TableCell>
            <TableCell>
              <div className="font-semibold">
                {e.invoiceId ? (
                  <Link href={`/invoices/${e.invoiceId}`} className="text-primary hover:underline">
                    {e.reference}
                  </Link>
                ) : (
                  e.label
                )}
              </div>
              <div className="text-xs text-muted-foreground">{e.invoiceId ? e.label : e.reference}</div>
            </TableCell>
            <TableCell className="text-right tabular-nums">{e.debit ? formatINR(e.debit) : ""}</TableCell>
            <TableCell className="text-right tabular-nums text-emerald-700">{e.credit ? formatINR(e.credit) : ""}</TableCell>
            <TableCell className="text-right font-semibold tabular-nums">
              {formatINR(Math.abs(e.balance))}
              <span className="ml-1 text-xs font-normal text-muted-foreground">{e.balance < 0 ? "Cr" : e.balance > 0 ? "Dr" : ""}</span>
            </TableCell>
            {canEdit && <TableCell>{e.paymentId && <DeletePaymentButton id={e.paymentId} />}</TableCell>}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
