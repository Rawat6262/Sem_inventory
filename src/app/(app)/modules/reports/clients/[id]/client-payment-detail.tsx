"use client";

import { Printer } from "lucide-react";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui";
import { BackLink, QueryState, Section, StatTile, TableWrap, td, th } from "../../_components/reports-ui";
import { fmtMoney, useClientPaymentReport, type GstSplit } from "@/lib/reports";

// A client's bill: every stall's amount before GST, the GST on it, and what's
// been paid. Prints without the app's menus.
export function ClientPaymentDetail() {
  const { id } = useParams<{ id: string }>();
  const report = useClientPaymentReport(id);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-2 print:hidden">
        <BackLink href="/modules/reports/clients">← All clients</BackLink>
        {report.data && (
          <Button variant="secondary" onClick={() => window.print()}>
            <Printer className="size-4" aria-hidden />
            Print bill
          </Button>
        )}
      </div>

      <QueryState queries={[report]}>
        {() => {
          const d = report.data!;
          const s = d.summary;
          return (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-xl font-semibold">{d.client.company || d.client.name}</h2>
                  {d.client.company && <p className="text-sm text-muted">{d.client.name}</p>}
                  {d.client.address && <p className="text-sm text-muted">{d.client.address}</p>}
                  {d.client.phone && <p className="text-sm text-muted">{d.client.phone}</p>}
                </div>
                <div className="text-right text-sm">
                  <p className="text-xs text-muted">Client GSTIN</p>
                  <p className="font-mono font-medium">{d.client.gstin || "Not added"}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 print:grid-cols-5">
                <StatTile label="Deal amount" value={fmtMoney(s.grand_deal_amount)} hint="Before GST" />
                <StatTile label="GST" value={fmtMoney(s.grand_gst)} />
                <StatTile label="Total with GST" value={fmtMoney(s.grand_total)} />
                <StatTile label="Paid" value={fmtMoney(s.grand_paid)} tone="success" />
                <StatTile label="Balance due" value={fmtMoney(s.grand_remaining)} tone={s.grand_remaining > 0 ? "warn" : "accent"} />
              </div>

              {d.exhibitions.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted">This client has no stalls booked yet.</p>
              ) : (
                d.exhibitions.map((exh) => (
                  <Section
                    key={exh.exhibition_id}
                    title={exh.exhibition_name}
                    description={`${exh.stalls_count} stall(s) · ${exh.financial_summary.paid_percentage}% paid`}
                  >
                    <TableWrap>
                      <table className="w-full text-sm">
                        <thead className="border-b border-line bg-surface-2/50">
                          <tr>
                            <th className={th}>Stall</th>
                            <th className={`${th} text-right`}>Amount</th>
                            <th className={`${th} text-right`}>GST</th>
                            <th className={`${th} text-right`}>Total</th>
                            <th className={`${th} text-right`}>Paid</th>
                            <th className={`${th} text-right`}>Balance</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                          {exh.stall_details.map((st, i) => (
                            <tr key={i}>
                              <td className={`${td} whitespace-normal`}>
                                {st.stall_name || "Stall"}
                                {st.stall_no ? <span className="text-muted"> (#{st.stall_no})</span> : null}
                                {st.stall_size && <div className="text-xs text-muted">{st.stall_size}</div>}
                              </td>
                              <td className={`${td} text-right tabular-nums`}>{fmtMoney(st.deal_amount)}</td>
                              <td className={`${td} text-right tabular-nums`}>
                                {fmtMoney(st.gst_amount)}
                                <div className="text-xs text-muted">{st.gst_rate}%</div>
                              </td>
                              <td className={`${td} text-right tabular-nums font-medium`}>{fmtMoney(st.total)}</td>
                              <td className={`${td} text-right tabular-nums text-success`}>{fmtMoney(st.paid)}</td>
                              <td className={`${td} text-right tabular-nums ${st.remaining > 0 ? "text-warn" : "text-muted"}`}>{fmtMoney(st.remaining)}</td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="border-t border-line bg-surface-2/50 font-semibold">
                          <tr>
                            <td className={td}>Total</td>
                            <td className={`${td} text-right tabular-nums`}>{fmtMoney(exh.financial_summary.deal_amount)}</td>
                            <td className={`${td} text-right tabular-nums`}>{fmtMoney(exh.financial_summary.gst_amount)}</td>
                            <td className={`${td} text-right tabular-nums`}>{fmtMoney(exh.financial_summary.total)}</td>
                            <td className={`${td} text-right tabular-nums`}>{fmtMoney(exh.financial_summary.paid)}</td>
                            <td className={`${td} text-right tabular-nums`}>{fmtMoney(exh.financial_summary.remaining)}</td>
                          </tr>
                        </tfoot>
                      </table>
                    </TableWrap>
                  </Section>
                ))
              )}

              {s.total_stalls > 0 && (
                <Section title="Tax summary" description="Amounts before GST, and the GST on them at each rate.">
                  <div className="ml-auto w-full max-w-md rounded-xl border border-line bg-surface p-4 text-sm">
                    <dl className="flex flex-col gap-1.5">
                      {s.gst_by_rate.map((r) => (
                        <Line key={r.rate} label={`Taxable at ${r.rate}%`} value={fmtMoney(r.taxable)} sub={r.gst ? `GST ${fmtMoney(r.gst)}` : "No GST"} />
                      ))}
                      <div className="my-1 border-t border-line" />
                      <Line label="Amount before GST" value={fmtMoney(s.grand_deal_amount)} />
                      <SplitLines split={s.gst_split} />
                      <div className="my-1 border-t border-line" />
                      <Line label="Total with GST" value={fmtMoney(s.grand_total)} strong />
                      <Line label="Paid" value={fmtMoney(s.grand_paid)} />
                      <Line label="Balance due" value={fmtMoney(s.grand_remaining)} strong />
                    </dl>
                    {s.gst_split.type === "unknown" && s.grand_gst > 0 && (
                      <p className="mt-3 text-xs text-muted print:hidden">Add the client&apos;s GSTIN to show it as CGST + SGST or IGST.</p>
                    )}
                  </div>
                </Section>
              )}
            </>
          );
        }}
      </QueryState>
    </div>
  );
}

function Line({ label, value, sub, strong }: { label: string; value: string; sub?: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className={strong ? "font-semibold" : "text-muted"}>
        {label}
        {sub && <span className="ml-2 text-xs text-muted">· {sub}</span>}
      </dt>
      <dd className={`tabular-nums ${strong ? "font-semibold" : ""}`}>{value}</dd>
    </div>
  );
}

// In the company's own state GST is half CGST, half SGST; from other states it's IGST.
function SplitLines({ split }: { split: GstSplit }) {
  if (split.type === "intra")
    return (
      <>
        <Line label="CGST" value={fmtMoney(split.cgst)} />
        <Line label="SGST" value={fmtMoney(split.sgst)} />
      </>
    );
  if (split.type === "inter") return <Line label="IGST" value={fmtMoney(split.igst)} />;
  return <Line label="GST" value={fmtMoney(split.gst)} />;
}
