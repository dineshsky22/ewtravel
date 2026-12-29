// The versions of one quotation with their lines and PDF links. Used by staff and by organisation members.
import { dateMY, dateTimeMY } from "@/lib/bookings/labels";
import type { QuotationDetail } from "@/lib/corporate/quotations";
import { formatMoney } from "@/lib/money";

const day = (d: string) => dateMY(new Date(`${d}T00:00:00+08:00`));

export function QuotationVersions({ q, versions, pdfBase }: { q: QuotationDetail; versions: QuotationDetail["versions"]; pdfBase: string }) {
  const newest = versions.at(-1)?.version;
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">Versions</h2>
      {[...versions].reverse().map((v) => (
        <article key={v.version} data-version={v.version} className={`rounded-lg border bg-white p-4 text-sm ${v.version === newest ? "border-sky-300" : "border-slate-200 opacity-80"}`}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-semibold">Version {v.version}: {v.title}{v.version === q.acceptedVersion ? <span className="ml-2 rounded bg-emerald-50 px-1.5 py-0.5 text-xs text-emerald-800">Accepted</span> : null}</h3>
            <a href={`${pdfBase}?v=${v.version}`} className="text-sky-800 underline">Download PDF</a>
          </div>
          <p className="mt-1 text-slate-500">
            {v.sentAt ? `Sent ${dateTimeMY(v.sentAt)}` : "Draft, not sent"} · valid until {day(v.validUntil)}{v.by ? ` · by ${v.by}` : ""}
          </p>
          <table className="mt-3 w-full text-left">
            <thead className="text-slate-500"><tr><th className="py-1 font-normal">Item</th><th className="py-1 text-right font-normal">Qty</th><th className="py-1 text-right font-normal">Unit</th><th className="py-1 text-right font-normal">Amount</th></tr></thead>
            <tbody>
              {v.lines.map((l, i) => (
                <tr key={i} className="border-t border-slate-100">
                  <td className="py-1.5 pr-2">{l.description}</td>
                  <td className="py-1.5 text-right tabular-nums">{l.quantity}</td>
                  <td className="py-1.5 text-right tabular-nums">{formatMoney(l.unitAmount, v.currency)}</td>
                  <td className="py-1.5 text-right tabular-nums">{formatMoney(l.unitAmount * l.quantity, v.currency)}</td>
                </tr>
              ))}
              <tr className="border-t border-slate-300 font-semibold"><td className="py-1.5" colSpan={3}>Total</td><td data-total className="py-1.5 text-right tabular-nums">{formatMoney(v.totalAmount, v.currency)}</td></tr>
            </tbody>
          </table>
          {v.notes ? <p className="mt-3 whitespace-pre-line text-slate-600">{v.notes}</p> : null}
        </article>
      ))}
    </section>
  );
}
