/** Blank CSV template for bulk startup upload (opens in Excel / Google Sheets). */
export function GET() {
  const csv = [
    "startup_name,tier,founder_name,founder_email,contract_start,contract_end,monthly_credits,tenant_code,legal_name,billing_address,gstin,state,billing_email",
    'Example Agritech,Launchpad,Asha Rao,asha@example.in,2026-04-01,2027-03-31,,T001,Example Agritech Private Limited,"12 Park Road, Ahmedabad 380015",,Gujarat (24),accounts@example.in',
    "Example Health,Drawing Board,Ravi Shah,ravi@example.in,,,,,,,,,",
  ].join("\r\n");
  return new Response(`\uFEFF${csv}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="miyeespace-startups-template.csv"',
    },
  });
}
