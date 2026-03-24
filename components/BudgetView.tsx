import { useState, useEffect } from 'react';
import { getBudgets, saveBudget } from '../lib/firebase-db';
import { Save } from 'lucide-react';

export default function BudgetView({ reports, categories, onRefresh }: { reports: any, categories: any[], onRefresh: () => void }) {
  const [selectedMonth, setSelectedMonth] = useState<string>('');
  const [budgets, setBudgets] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [editBudgets, setEditBudgets] = useState<{ [key: string]: string }>({});
  const [message, setMessage] = useState('');

  const { availableMonths, incomeStatement } = reports;
  const currentMonth = selectedMonth || (availableMonths && availableMonths.length > 0 ? availableMonths[0] : '');

  useEffect(() => {
    const loadBudgets = async () => {
      if (!currentMonth) return;
      try {
        const data = await getBudgets(currentMonth);
        setBudgets(data);
        
        const initialEdits: { [key: string]: string } = {};
        data.forEach((b: any) => {
          initialEdits[b.category] = b.amount.toString();
        });
        setEditBudgets(initialEdits);
      } catch (error) {
        console.error('Error loading budgets:', error);
        setMessage('Error loading budgets: ' + String(error));
      }
    };

    loadBudgets();
  }, [currentMonth]);

  const handleSave = async (category: string) => {
    const amount = parseFloat(editBudgets[category] || '0');
    if (isNaN(amount)) return;
    
    setLoading(true);
    try {
      await saveBudget(category, amount, currentMonth);
      
      const data = await getBudgets(currentMonth);
      setBudgets(data);
      const initialEdits: { [key: string]: string } = {};
      data.forEach((b: any) => {
        initialEdits[b.category] = b.amount.toString();
      });
      setEditBudgets(initialEdits);
      setMessage('');
    } catch (error) {
      console.error('Error saving budget:', error);
      setMessage('Error saving budget: ' + String(error));
    }
    
    setLoading(false);
  };

  const handleAmountChange = (category: string, value: string) => {
    setEditBudgets(prev => ({ ...prev, [category]: value }));
  };

  // Calculate actuals for the selected month
  const actuals: { [key: string]: number } = {};
  if (incomeStatement) {
    incomeStatement.forEach((item: any) => {
      if (item.month === currentMonth) {
        actuals[item.category] = (actuals[item.category] || 0) + item.total;
      }
    });
  }

  // Combine categories
  const allCategories = Array.from(new Set([
    ...categories.map(c => c.name),
    ...Object.keys(actuals)
  ])).sort();

  return (
    <div className="p-6 space-y-6">
      {message && (
        <div className="bg-[#111] border border-[#ff9900] text-[#ff9900] p-2 text-xs font-mono">
          {message}
        </div>
      )}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <h2 className="text-xl font-mono font-bold text-[#d4d4d4]">BUDGET</h2>
        <select
          value={currentMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          className="bbg-input w-full sm:w-48"
        >
          {availableMonths?.map((m: string) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h3 className="font-mono text-[#ff9900] text-xs font-bold tracking-wider">INCOME STATEMENT BUDGET VS ACTUAL</h3>
        </div>
        <div className="p-4 overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>CATEGORY</th>
                <th className="text-right">BUDGET</th>
                <th className="text-right">ACTUAL</th>
                <th className="text-right">VARIANCE</th>
                <th className="text-right">ACTION</th>
              </tr>
            </thead>
            <tbody>
              {allCategories.map(cat => {
                const actual = actuals[cat] || 0;
                const budgetStr = editBudgets[cat] || '0';
                const budget = parseFloat(budgetStr) || 0;
                const variance = actual - budget;
                const isExpense = actual < 0 || categories.find(c => c.name === cat)?.type === 'expense';
                
                // For expenses, a positive variance (actual > budget) is bad if actual is negative.
                // Actually, actuals for expenses are negative. Budget for expenses should probably be positive.
                // Let's assume budget is entered as a positive number for both income and expenses.
                // If expense, actual is negative. Variance = Math.abs(actual) - budget.
                const absActual = Math.abs(actual);
                const varAmount = isExpense ? budget - absActual : actual - budget;
                const varColor = varAmount >= 0 ? 'text-[#22c55e]' : 'text-[#ef4444]';

                return (
                  <tr key={cat}>
                    <td className="font-semibold">{cat}</td>
                    <td className="text-right">
                      <input
                        type="number"
                        value={editBudgets[cat] || ''}
                        onChange={(e) => handleAmountChange(cat, e.target.value)}
                        className="bbg-input w-24 text-right"
                        placeholder="0.00"
                      />
                    </td>
                    <td className={`text-right ${actual > 0 ? 'text-[#22c55e]' : actual < 0 ? 'text-[#ef4444]' : 'text-[#737373]'}`}>
                      ${absActual.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className={`text-right ${varColor}`}>
                      {varAmount > 0 ? '+' : ''}${varAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="text-right">
                      <button
                        onClick={() => handleSave(cat)}
                        disabled={loading}
                        className="text-[#4da6ff] hover:text-[#60a5fa] transition-colors"
                      >
                        <Save size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
