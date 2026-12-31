import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireOrgRole } from "@/lib/auth/session";
import { contractStatus, getAvailableCabins, getTierDefaults } from "@/lib/queries";
import { TIER_LABEL } from "@/lib/domain";
import { addMonths, ddmmyyyy, formatCredits, formatMonth, monthStartIST, todayIST } from "@/lib/utils";
import { formatINR, formatRupees } from "@/lib/billing";
import { byName, parseDateRange } from "@/lib/floors";
import { loadDocItems } from "@/lib/document-queries";
import { loadLedger } from "@/lib/ledger";
import { Allotments } from "@/components/startups/allotments";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StartupForm } from "@/components/startups/startup-form";
import { ContractBadge } from "@/components/startups/contract-badge";
import { AddPersonForm } from "@/components/team/add-person-form";
import { PeopleTable } from "@/components/team/people-table";
import { parseTab, StartupTabs } from "@/components/startups/startup-tabs";
import { CompanyForm } from "@/components/startups/company-form";
import { LeaseApproval, LeaseForm } from "@/components/startups/lease-form";
import { CreditTerms } from "@/components/startups/credit-terms";
import { Deposits } from "@/components/startups/deposits";
import { DocumentChecklist } from "@/components/documents/checklist";
import { LedgerTable } from "@/components/accounts/ledger-table";
import { PaymentForm } from "@/components/accounts/payment-form";
import { StatCard } from "@/components/credits/stat-card";
import type { Tables } from "@/types/database.types";

const STATUS_LABEL: Record<string, string> = { ACTIVE: "Active", ON_NOTICE: "On notice", EXITED: "Exited" };

export default async function StartupDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ startupId: string }>;
  searchParams: Promise<{ created?: string; tab?: string }>;
}) {
  const [{ startupId }, sp, profile] = await Promise.all([params, searchParams, requireOrgRole("ADMIN")]);
  const tab = parseTab(sp.tab);
  const supabase = await createClient();
  const { data: startup } = await supabase.from("startups").select("*").eq("id", startupId).maybeSingle();
  if (!startup) notFound();
  const today = todayIST();
  const current = monthStartIST();

  const { data: approver } = tab === "lease" && startup.lease_approved_by
    ? await supabase.from("users").select("full_name").eq("id", startup.lease_approved_by).maybeSingle()
    : { data: null };

  return (
    <>
      <Link href="/admin/startups" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Startups
      </Link>
      <PageHeader
        title={startup.name}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <Badge variant="accent">{TIER_LABEL[startup.tier]}</Badge>
            <ContractBadge status={contractStatus(startup, today)} />
            {startup.tenant_status !== "ACTIVE" && <Badge variant="muted">{STATUS_LABEL[startup.tenant_status]}</Badge>}
            {startup.tenant_code && <Badge variant="muted">{startup.tenant_code}</Badge>}
            {!startup.lease_approved_at && <Badge variant="danger">Lease to approve</Badge>}
          </span>
        }
      />
      <StartupTabs startupId={startup.id} current={tab} flags={startup.lease_approved_at ? undefined : { lease: "!" }} />

      {tab === "overview" && <Overview startup={startup} created={Boolean(sp.created)} current={current} org={profile.organization} />}

      {tab === "company" && (
        <Card>
          <CardHeader>
            <CardTitle>Company & KYC</CardTitle>
            <CardDescription>Legal and tax details, invoice address and emails, and the main contact.</CardDescription>
          </CardHeader>
          <CardContent>
            <CompanyForm startup={startup} />
          </CardContent>
        </Card>
      )}

      {tab === "lease" && (
        <Card>
          <CardHeader>
            <CardTitle>Lease</CardTitle>
            <CardDescription>
              Lease period {ddmmyyyy(startup.contract_start)} to {ddmmyyyy(startup.contract_end)} (change it on Overview).
              Rent is under Rent & credits, the deposit schedule under Security deposit.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            <LeaseApproval startupId={startup.id} approvedAt={startup.lease_approved_at} approvedBy={approver?.full_name ?? null} />
            <LeaseForm startup={startup} />
          </CardContent>
        </Card>
      )}

      {tab === "rent" && <RentTab startupId={startup.id} contractStart={startup.contract_start} contractEnd={startup.contract_end} today={today} current={current} />}

      {tab === "deposit" && <DepositTab startupId={startup.id} agreed={startup.security_deposit} today={today} defaultDue={startup.contract_start > today ? startup.contract_start : today} />}

      {tab === "documents" && (
        <Card>
          <CardHeader>
            <CardTitle>Documents</CardTitle>
            <CardDescription>
              KYC and agreement checklist. The founder can upload these too, from their own Documents page. Files are
              private: only your admins and the startup&apos;s founder can open them.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DocumentChecklist startupId={startup.id} items={await loadDocItems(startup.id, profile.id)} today={today} isAdmin />
          </CardContent>
        </Card>
      )}

      {tab === "account" && <AccountTab startupId={startup.id} today={today} />}
    </>
  );
}

async function Overview({
  startup,
  created,
  current,
  org,
}: {
  startup: Tables<"startups">;
  created: boolean;
  current: string;
  org: Parameters<typeof getTierDefaults>[0];
}) {
  const supabase = await createClient();
  const [{ data: people }, cabins] = await Promise.all([
    supabase.from("users").select("id, full_name, email, role, is_active").eq("startup_id", startup.id).order("role").order("full_name"),
    getAvailableCabins(startup.id),
  ]);
  const firstMonth = `${startup.contract_start.slice(0, 7)}-01`;
  const months: string[] = [];
  for (let m = current; m >= firstMonth && months.length < 6; m = addMonths(m, -1)) months.push(m);
  return (
    <>
      {created && (people ?? []).length === 0 && (
        <p className="rounded-md bg-primary-soft px-4 py-3 text-sm text-primary">
          Startup created. Add the founder below so they can sign in and invite their team, then fill in Company & KYC
          and Lease.
        </p>
      )}
      <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent>
            <StartupForm startup={startup} cabins={cabins} tierDefaults={getTierDefaults(org)} />
          </CardContent>
        </Card>
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Statements</CardTitle>
            <CardDescription>Credit use and overage by month.</CardDescription>
          </CardHeader>
          <CardContent>
            {months.length > 0 ? (
              <ul className="flex flex-col gap-1">
                {months.map((m) => (
                  <li key={m}>
                    <Link
                      href={`/statements/${startup.id}/${m.slice(0, 7)}`}
                      className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-primary-soft hover:text-primary"
                    >
                      <FileText className="size-4" /> {formatMonth(m)}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Available once the contract starts.</p>
            )}
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>People</CardTitle>
        </CardHeader>
        <PeopleTable people={people ?? []} canManage={() => true} />
        <CardContent className="mt-2 flex flex-col gap-3 border-t pt-5">
          <h4 className="text-sm font-bold">Add a person</h4>
          <AddPersonForm mode="admin" startups={[]} fixedStartupId={startup.id} />
        </CardContent>
      </Card>
    </>
  );
}

async function RentTab({
  startupId,
  contractStart,
  contractEnd,
  today,
  current,
}: {
  startupId: string;
  contractStart: string;
  contractEnd: string;
  today: string;
  current: string;
}) {
  const supabase = await createClient();
  const [{ data: plans }, { data: allotments }, { data: creditsNow }, { data: termCredits }, { data: terms }, { data: seatRows }, { data: held }, { data: property }] =
    await Promise.all([
      supabase.from("seat_plans").select("id, name, seats, monthly_price, property:properties(name)").eq("is_active", true).order("seats"),
      supabase
        .from("allotments")
        .select("*, plan:seat_plans(name, seats, property:properties(name))")
        .eq("startup_id", startupId)
        .order("start_date", { ascending: false }),
      supabase.rpc("startup_month_credits", { p_startup_id: startupId, p_month: current }),
      supabase.rpc("startup_term_credits", { p_startup_id: startupId, p_month: current }),
      supabase.from("credit_terms").select("*").eq("startup_id", startupId).order("start_month", { ascending: false }),
      supabase
        .from("seats")
        .select("id, name, seat_plan_id, unit:units(name), floor:floors(name, level, building:buildings(name))")
        .eq("is_active", true)
        .not("seat_plan_id", "is", null),
      supabase.from("allotment_seats").select("seat_id, allotment_id, during"),
      supabase.from("properties").select("credit_value").order("created_at").limit(1).maybeSingle(),
    ]);
  const seatName = new Map((seatRows ?? []).map((s) => [s.id, s.name]));
  const seatOptions = (seatRows ?? []).map((s) => ({
    id: s.id,
    name: s.name,
    planId: s.seat_plan_id!,
    place: `${s.floor?.building?.name ?? ""} · ${s.floor?.name ?? ""} · ${s.unit?.name ?? ""}`,
    sort: `${s.floor?.building?.name ?? ""}|${String((s.floor?.level ?? 0) + 100).padStart(3, "0")}|${s.unit?.name ?? ""}`,
    held: (held ?? []).filter((h) => h.seat_id === s.id).map((h) => parseDateRange(h.during as string)),
  }));
  const activeRows = (allotments ?? []).filter((a) => a.start_date <= today && (!a.end_date || a.end_date >= today));
  const seatsNow = activeRows.reduce((s, a) => s + a.quantity * (a.plan?.seats ?? 0), 0);
  const rentNow = activeRows.reduce((s, a) => s + a.quantity * Number(a.monthly_price), 0);
  const fromTerms = Number(termCredits ?? 0);

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Seats and monthly rent</CardTitle>
          <CardDescription>
            Now: {seatsNow} seat{seatsNow === 1 ? "" : "s"} · {formatRupees(rentNow)} a month · {formatCredits(Number(creditsNow ?? 0))}{" "}
            free credits this month{fromTerms ? ` (incl. ${formatCredits(fromTerms)} from credit terms)` : ""}. Rent goes on
            the contracted invoice each month; use the rising-arrow button on a row for yearly escalation.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Allotments
            startupId={startupId}
            today={today}
            defaultStart={contractStart > today ? contractStart : current}
            plans={(plans ?? []).map((p) => ({
              id: p.id,
              name: p.name,
              seats: p.seats,
              monthlyPrice: Number(p.monthly_price),
              propertyName: p.property?.name ?? "",
            }))}
            rows={(allotments ?? []).map((a) => ({
              id: a.id,
              planName: a.plan?.name ?? "",
              propertyName: a.plan?.property?.name ?? "",
              seats: a.plan?.seats ?? 0,
              quantity: a.quantity,
              monthlyPrice: Number(a.monthly_price),
              startDate: a.start_date,
              endDate: a.end_date,
              note: a.note,
              seatNames: (held ?? [])
                .filter((h) => h.allotment_id === a.id)
                .map((h) => seatName.get(h.seat_id) ?? "")
                .filter(Boolean)
                .sort(byName),
              escalationPct: Number(a.escalation_pct),
              escalationStart: a.escalation_start,
              escalationEvery: a.escalation_every_months,
            }))}
            seats={seatOptions}
          />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Credits and discounts</CardTitle>
          <CardDescription>
            Extra free meeting-room credits for a period, or a discount on rent or meeting-room invoices. Discounts show as
            a line on the invoice.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CreditTerms
            startupId={startupId}
            creditValue={Number(property?.credit_value ?? 500)}
            defaultStart={current.slice(0, 7)}
            defaultEnd={(contractEnd > current ? contractEnd : current).slice(0, 7)}
            rows={(terms ?? []).map((t) => ({
              id: t.id,
              kind: t.kind,
              appliesTo: t.applies_to,
              startMonth: t.start_month,
              endMonth: t.end_month,
              value: Number(t.value),
              remarks: t.remarks,
              isActive: t.is_active,
            }))}
          />
        </CardContent>
      </Card>
    </>
  );
}

async function DepositTab({ startupId, agreed, today, defaultDue }: { startupId: string; agreed: number | null; today: string; defaultDue: string }) {
  const supabase = await createClient();
  const { data: rows } = await supabase.from("deposit_entries").select("*").eq("startup_id", startupId).order("due_date");
  return (
    <Card>
      <CardHeader>
        <CardTitle>Security deposit</CardTitle>
        <CardDescription>
          The agreed amount is set on the Lease tab. Schedule when it is due (in one go or in parts), mark what has come in,
          and record the refund when the startup leaves.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Deposits
          startupId={startupId}
          agreed={agreed === null ? null : Number(agreed)}
          today={today}
          defaultDue={defaultDue}
          rows={(rows ?? []).map((r) => ({
            id: r.id,
            kind: r.kind,
            dueDate: r.due_date,
            amount: Number(r.amount),
            received: r.received,
            receivedDate: r.received_date,
            description: r.description,
          }))}
        />
      </CardContent>
    </Card>
  );
}

async function AccountTab({ startupId, today }: { startupId: string; today: string }) {
  const ledger = await loadLedger(startupId);
  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        <StatCard label="Invoiced" value={formatINR(ledger.invoiced)} hint="Issued invoices and debit notes" tone="primary" />
        <StatCard label="Received" value={formatINR(ledger.received)} hint="Payments and TDS" />
        <StatCard
          label={ledger.outstanding < 0 ? "Advance held" : "Outstanding"}
          value={formatINR(Math.abs(ledger.outstanding))}
          hint={ledger.open.length ? `${ledger.open.length} invoice${ledger.open.length === 1 ? "" : "s"} unpaid` : "Nothing due"}
          tone={ledger.outstanding > 0 ? "accent" : undefined}
        />
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Record a payment</CardTitle>
          <CardDescription>Pick the invoice it settles, or leave it as an advance. Enter TDS separately so the invoice still closes.</CardDescription>
        </CardHeader>
        <CardContent>
          <PaymentForm startupId={startupId} openInvoices={ledger.open} today={today} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Statement of account</CardTitle>
        </CardHeader>
        <LedgerTable entries={ledger.entries} canEdit />
      </Card>
    </>
  );
}

