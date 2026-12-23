import { requireStaff } from "@/lib/auth/current";
import { formatMoney } from "@/lib/money";
import { describePromotion, listPromotions } from "@/lib/promotions";
import { todayMY } from "@/lib/search";
import { togglePromotion } from "./actions";
import { PromotionForm } from "./form";

export default async function PromotionsPage() {
  await requireStaff("promotions.manage");
  const rows = await listPromotions();
  const today = todayMY();
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Promotions</h1>
      <p className="text-sm text-slate-600">Codes customers type at checkout. Flights use them now; other bookings will as their checkout is built.</p>
      <PromotionForm today={today} />
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-slate-600">
            <tr>{["Code", "Discount", "For", "Dates", "Used", "Status", ""].map((h) => <th key={h} className="px-4 py-2">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const live = p.isActive && today >= p.startsOn && today <= p.endsOn && (p.maxUses === null || p.usedCount < p.maxUses);
              return (
                <tr key={p.id} className="border-t border-slate-100 align-top">
                  <td className="px-4 py-2"><strong>{p.code}</strong><span className="block text-slate-500">{p.description}</span></td>
                  <td className="whitespace-nowrap px-4 py-2">{describePromotion(p)}{p.minSpend ? <span className="block text-slate-500">min {formatMoney(p.minSpend)}</span> : null}</td>
                  <td className="px-4 py-2">{p.productType ? `${p.productType[0]!.toUpperCase()}${p.productType.slice(1)}s` : "Everything"}</td>
                  <td className="whitespace-nowrap px-4 py-2">{p.startsOn} to {p.endsOn}</td>
                  <td className="px-4 py-2 tabular-nums">{p.usedCount}{p.maxUses !== null ? ` of ${p.maxUses}` : ""}</td>
                  <td className="px-4 py-2">{!p.isActive ? "Stopped" : live ? "Live" : today < p.startsOn ? "Not started" : "Ended"}</td>
                  <td className="px-4 py-2">
                    <form action={togglePromotion}>
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="active" value={p.isActive ? "false" : "true"} />
                      <button className="text-sky-800 underline">{p.isActive ? "Stop" : "Resume"}</button>
                    </form>
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 ? <tr><td colSpan={7} className="px-4 py-6 text-center text-slate-500">No promotions yet.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
