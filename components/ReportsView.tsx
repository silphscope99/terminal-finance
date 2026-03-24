import { useState, useEffect } from 'react';
import { Download, Filter } from 'lucide-react';

export default function ReportsView({ reports, portfolio, livePrices }: any) {
  const { incomeStatement, balanceSheet, cashFlowDetails, availableMonths } = reports;
  const [selectedMonth, setSelectedMonth] = useState<string>('');

  const currentMonth = selectedMonth || (availableMonths && availableMonths.length > 0 ? availableMonths[0] : '');

  // Filter data by selected month
  const filteredIncome = incomeStatement?.filter((item: any) => item.month === currentMonth) || [];
  const filteredInflows = cashFlowDetails?.inflows?.filter((item: any) => item.month === currentMonth) || [];
  const filteredOutflows = cashFlowDetails?.outflows?.filter((item: any) => item.month === currentMonth) || [];

  const totalIncome = filteredIncome.filter((i: any) => i.total > 0).reduce((sum: number, i: any) => sum + i.total, 0);
  const totalExpenses = filteredIncome.filter((i: any) => i.total < 0).reduce((sum: number, i: any) => sum + Math.abs(i.total), 0);
  const netIncome = totalIncome - totalExpenses;

  const assetTypes = ['asset', 'bullion', 'collectable', 'real_estate', 'vehicle', 'investment'];
  const liabilityTypes = ['liability', 'mortgage', 'loan'];

  const totalAssets = balanceSheet?.filter((b: any) => assetTypes.includes(b.type)).reduce((sum: number, b: any) => sum + b.total, 0) || 0;
  const totalLiabilities = balanceSheet?.filter((b: any) => liabilityTypes.includes(b.type)).reduce((sum: number, b: any) => sum + b.total, 0) || 0;

  const portfolioValue = (portfolio || []).reduce((sum: number, item: any) => {
    const price = livePrices?.[item.ticker] || 0;
    return sum + (price * item.shares);
  }, 0);

  const combinedAssets = totalAssets + portfolioValue;

  const totalInflows = filteredInflows.reduce((sum: number, i: any) => sum + i.total, 0);
  const totalOutflows = filteredOutflows.reduce((sum: number, i: any) => sum + Math.abs(i.total), 0);
  const netCashFlow = totalInflows - totalOutflows;

  return (
    <div className="h-full overflow-y-auto snap-y snap-mandatory scroll-smooth p-6 space-y-8">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between snap-start pt-2 gap-4">
        <h2 className="text-xl font-mono font-bold text-[#d4d4d4]">FINANCIAL REPORTS</h2>
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <Filter size={14} className="text-[#737373]" />
            <select
              value={currentMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="bbg-input w-40 sm:w-48"
            >
              {availableMonths?.map((m: string) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Income Statement */}
      <div className="panel snap-start">
        <div className="panel-header">Income Statement - {currentMonth}</div>
        <div className="p-4 overflow-x-auto">
          <table className="data-table mb-4">
            <tbody>
              <tr>
                <th colSpan={2} className="text-[#ff9900] bg-[#111] py-1 px-2">INCOME</th>
              </tr>
              {filteredIncome.filter((i: any) => i.total > 0).map((item: any, idx: number) => (
                <tr key={`inc-${idx}`}>
                  <td>{item.category}</td>
                  <td className="text-right text-pos">${item.total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                </tr>
              ))}
              <tr className="bg-[#111]">
                <td className="font-bold">Total Income</td>
                <td className="text-right font-bold text-pos">${totalIncome.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
              </tr>
              <tr>
                <th colSpan={2} className="text-[#ff9900] bg-[#111] py-1 px-2 mt-4">EXPENSES</th>
              </tr>
              {filteredIncome.filter((i: any) => i.total < 0).map((item: any, idx: number) => (
                <tr key={`exp-${idx}`}>
                  <td>{item.category}</td>
                  <td className="text-right text-neg">${Math.abs(item.total).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                </tr>
              ))}
              <tr className="bg-[#111]">
                <td className="font-bold">Total Expenses</td>
                <td className="text-right font-bold text-neg">${totalExpenses.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
              </tr>
              <tr className="border-t-2 border-[#1f1f1f]">
                <td className="font-bold pt-3 text-[#4da6ff]">NET INCOME</td>
                <td className={`text-right font-bold pt-3 ${netIncome >= 0 ? 'text-pos' : 'text-neg'}`}>
                  ${netIncome.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Cash Flow Statement */}
      <div className="panel snap-start">
        <div className="panel-header">Cash Flow Statement - {currentMonth}</div>
        <div className="p-4 overflow-x-auto">
          <table className="data-table mb-4">
            <tbody>
              <tr>
                <th colSpan={2} className="text-[#00cc66] bg-[#111] py-1 px-2">CASH INFLOWS</th>
              </tr>
              {filteredInflows.map((item: any, idx: number) => (
                <tr key={`inflow-${idx}`}>
                  <td>{item.category}</td>
                  <td className="text-right text-pos">${item.total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                </tr>
              ))}
              <tr className="bg-[#111]">
                <td className="font-bold">Total Inflows</td>
                <td className="text-right font-bold text-pos">${totalInflows.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
              </tr>
              <tr>
                <th colSpan={2} className="text-[#ff3333] bg-[#111] py-1 px-2 mt-4">CASH OUTFLOWS</th>
              </tr>
              {filteredOutflows.map((item: any, idx: number) => (
                <tr key={`outflow-${idx}`}>
                  <td>{item.category}</td>
                  <td className="text-right text-neg">${Math.abs(item.total).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                </tr>
              ))}
              <tr className="bg-[#111]">
                <td className="font-bold">Total Outflows</td>
                <td className="text-right font-bold text-neg">${totalOutflows.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
              </tr>
              <tr className="border-t-2 border-[#1f1f1f]">
                <td className="font-bold pt-3 text-[#4da6ff]">NET CASH FLOW</td>
                <td className={`text-right font-bold pt-3 ${netCashFlow >= 0 ? 'text-pos' : 'text-neg'}`}>
                  ${netCashFlow.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Balance Sheet */}
      <div className="panel snap-start">
        <div className="panel-header">Balance Sheet (Current)</div>
        <div className="p-4 overflow-x-auto">
          <table className="data-table">
            <tbody>
              <tr>
                <td className="font-bold">Cash Assets</td>
                <td className="text-right text-pos">${totalAssets.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
              </tr>
              <tr>
                <td className="font-bold">Portfolio Assets</td>
                <td className="text-right text-[#4da6ff]">${portfolioValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
              </tr>
              <tr className="bg-[#111]">
                <td className="font-bold">Total Assets</td>
                <td className="text-right font-bold text-pos">${combinedAssets.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
              </tr>
              <tr>
                <td className="font-bold">Liabilities</td>
                <td className="text-right text-neg">${totalLiabilities.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
              </tr>
              <tr className="border-t-2 border-[#1f1f1f]">
                <td className="font-bold pt-3 text-[#4da6ff]">NET WORTH</td>
                <td className={`text-right font-bold pt-3 ${combinedAssets - totalLiabilities >= 0 ? 'text-pos' : 'text-neg'}`}>
                  ${(combinedAssets - totalLiabilities).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
