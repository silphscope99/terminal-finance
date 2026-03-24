import { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { getUserPreferences, getBudgets } from '../lib/firebase-db';
import { GoogleGenAI } from '@google/genai';
import { AlertTriangle, Sparkles } from 'lucide-react';

export default function DashboardView({ accounts, transactions, reports, portfolio, livePrices }: any) {
  const [prefs, setPrefs] = useState<any>({ budgetAlerts: true });
  const [aiSuggestion, setAiSuggestion] = useState<string>('');
  const [loadingAi, setLoadingAi] = useState(false);
  const [budgets, setBudgets] = useState<any[]>([]);

  const currentMonth = new Date().toISOString().substring(0, 7);

  useEffect(() => {
    const loadPrefsAndBudgets = async () => {
      const p = await getUserPreferences();
      setPrefs(p);
      if (p.budgetAlerts) {
        const b = await getBudgets(currentMonth);
        setBudgets(b);
      }
    };
    loadPrefsAndBudgets();
  }, [currentMonth]);

  // Calculate net worth
  const assetTypes = ['asset', 'bullion', 'collectable', 'real_estate', 'vehicle', 'investment'];
  const liabilityTypes = ['liability', 'mortgage', 'loan'];

  const assets = accounts.filter((a: any) => assetTypes.includes(a.type)).reduce((sum: number, a: any) => sum + a.balance, 0);
  const liabilities = accounts.filter((a: any) => liabilityTypes.includes(a.type)).reduce((sum: number, a: any) => sum + a.balance, 0);
  
  const portfolioValue = (portfolio || []).reduce((sum: number, item: any) => {
    const price = livePrices?.[item.ticker] || 0;
    return sum + (price * item.shares);
  }, 0);

  const totalAssets = assets + portfolioValue;
  const netWorth = totalAssets - liabilities;

  // Calculate budget alerts
  const budgetAlerts = [];
  
  if (prefs.budgetAlerts && budgets.length > 0) {
    const currentMonthExpenses = transactions
      .filter((t: any) => t.date.startsWith(currentMonth) && t.amount < 0)
      .reduce((acc: any, t: any) => {
        acc[t.category] = (acc[t.category] || 0) + Math.abs(t.amount);
        return acc;
      }, {});

    for (const b of budgets) {
      const spent = currentMonthExpenses[b.category] || 0;
      if (spent > b.amount) {
        budgetAlerts.push({ category: b.category, spent, limit: b.amount });
      }
    }
  }

  // Gemini AI Liquidity Suggestion
  useEffect(() => {
    const getAiSuggestion = async () => {
      if (!process.env.NEXT_PUBLIC_GEMINI_API_KEY) return;
      
      const cashAccounts = accounts.filter((a: any) => a.type === 'asset').reduce((sum: number, a: any) => sum + a.balance, 0);
      if (cashAccounts <= 0) return;

      setLoadingAi(true);
      try {
        const ai = new GoogleGenAI({ apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY });
        const response = await ai.models.generateContent({
          model: 'gemini-3-flash-preview',
          contents: `I have $${cashAccounts.toFixed(2)} in cash assets and $${portfolioValue.toFixed(2)} in my investment portfolio. My total net worth is $${netWorth.toFixed(2)}. Do I have excess liquidity? If so, suggest a capital allocation strategy in exactly 2 short sentences. Be direct and professional.`,
        });
        setAiSuggestion(response.text || '');
      } catch (e) {
        console.error('Error fetching AI suggestion:', e);
      }
      setLoadingAi(false);
    };

    // Only run once when data is available
    if (accounts.length > 0 && !aiSuggestion && !loadingAi) {
      getAiSuggestion();
    }
  }, [accounts, portfolioValue, netWorth]);

  const combinedData = (reports.cashFlow || []).map((d: any) => ({...d}));
  if (reports.forecast && combinedData.length > 0) {
    const lastHistorical = combinedData[combinedData.length - 1];
    lastHistorical.incomeForecast = lastHistorical.income;
    lastHistorical.expensesForecast = lastHistorical.expenses;
    
    reports.forecast.forEach((f: any) => {
      combinedData.push({
        month: f.month,
        incomeForecast: f.income,
        expensesForecast: f.expenses,
      });
    });
  } else if (reports.forecast) {
    reports.forecast.forEach((f: any) => {
      combinedData.push({
        month: f.month,
        incomeForecast: f.income,
        expensesForecast: f.expenses,
      });
    });
  }

  // Calculate historical net worth trend
  const months = [...(reports.availableMonths || [])].reverse();
  const netWorthTrend = months.map(month => {
    const monthAssets = accounts.filter((a: any) => assetTypes.includes(a.type)).reduce((sum: number, a: any) => {
      const txSum = transactions
        .filter((tx: any) => tx.account_id === a.id && tx.date.substring(0, 7) <= month)
        .reduce((s: number, tx: any) => s + tx.amount, 0);
      return sum + (a.opening_balance || 0) + txSum;
    }, 0);

    const monthLiabilities = accounts.filter((a: any) => liabilityTypes.includes(a.type)).reduce((sum: number, a: any) => {
      const txSum = transactions
        .filter((tx: any) => tx.account_id === a.id && tx.date.substring(0, 7) <= month)
        .reduce((s: number, tx: any) => s + tx.amount, 0);
      return sum + (a.opening_balance || 0) + txSum;
    }, 0);

    return {
      month,
      netWorth: monthAssets + portfolioValue - monthLiabilities
    };
  });

  return (
    <div className="space-y-4">
      {prefs.budgetAlerts && budgetAlerts.length > 0 && (
        <div className="bg-[#111] border border-[#ef4444] p-3 rounded-sm flex flex-col gap-2">
          {budgetAlerts.map((alert, idx) => (
            <div key={idx} className="flex items-center gap-2 text-[#ef4444] text-xs font-mono">
              <AlertTriangle size={14} />
              <span>BUDGET ALERT: You have exceeded your {alert.category} budget by ${(alert.spent - alert.limit).toFixed(2)}.</span>
            </div>
          ))}
        </div>
      )}

      {aiSuggestion && (
        <div className="bg-[#111] border border-[#ff9900] p-4 rounded-sm">
          <div className="flex items-center gap-2 text-[#ff9900] font-mono text-xs font-bold mb-2 tracking-wider">
            <Sparkles size={14} />
            AI LIQUIDITY ANALYSIS
          </div>
          <p className="text-[#d4d4d4] text-sm leading-relaxed">{aiSuggestion}</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="panel">
          <div className="panel-header">Net Worth</div>
          <div className="p-4">
            <div className={`text-3xl font-medium ${netWorth >= 0 ? 'text-pos' : 'text-neg'}`}>
              ${netWorth.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
        </div>
        <div className="panel">
          <div className="panel-header">Total Assets</div>
          <div className="p-4">
            <div className="text-3xl font-medium text-pos">${totalAssets.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
          </div>
        </div>
        <div className="panel">
          <div className="panel-header">Portfolio Value</div>
          <div className="p-4">
            <div className="text-3xl font-medium text-[#4da6ff]">${portfolioValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
          </div>
        </div>
        <div className="panel">
          <div className="panel-header">Total Liabilities</div>
          <div className="p-4">
            <div className="text-3xl font-medium text-neg">${liabilities.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        <div className="panel h-96">
          <div className="panel-header">Cash Flow Trend & Forecast</div>
          <div className="p-4 h-full" style={{ minHeight: 0 }}>
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
              <LineChart data={combinedData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f1f1f" vertical={false} />
                <XAxis dataKey="month" stroke="#737373" tick={{fill: '#737373', fontSize: 11}} axisLine={{stroke: '#1f1f1f'}} tickLine={false} />
                <YAxis stroke="#737373" tick={{fill: '#737373', fontSize: 11}} axisLine={{stroke: '#1f1f1f'}} tickLine={false} tickFormatter={(value) => `$${value.toLocaleString()}`} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0a0a0a', border: '1px solid #1f1f1f', color: '#d4d4d4' }} 
                  itemStyle={{ fontSize: 12 }}
                  labelStyle={{ fontSize: 11, color: '#737373', marginBottom: 4 }}
                  formatter={(value: any, name: any) => [`$${Number(value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, name]}
                />
                <Legend wrapperStyle={{ fontSize: 11, paddingTop: 10 }} />
                <Line type="monotone" dataKey="income" stroke="#00cc66" strokeWidth={2} dot={{ r: 3 }} name="Income" />
                <Line type="monotone" dataKey="expenses" stroke="#ff3333" strokeWidth={2} dot={{ r: 3 }} name="Expenses" />
                <Line type="monotone" dataKey="incomeForecast" stroke="#00cc66" strokeWidth={2} strokeDasharray="5 5" dot={false} name="Proj. Income" legendType="none" />
                <Line type="monotone" dataKey="expensesForecast" stroke="#ff3333" strokeWidth={2} strokeDasharray="5 5" dot={false} name="Proj. Expenses" legendType="none" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel h-96">
          <div className="panel-header">Net Worth Trend</div>
          <div className="p-4 h-full" style={{ minHeight: 0 }}>
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
              <LineChart data={netWorthTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f1f1f" vertical={false} />
                <XAxis dataKey="month" stroke="#737373" tick={{fill: '#737373', fontSize: 11}} axisLine={{stroke: '#1f1f1f'}} tickLine={false} />
                <YAxis stroke="#737373" tick={{fill: '#737373', fontSize: 11}} axisLine={{stroke: '#1f1f1f'}} tickLine={false} tickFormatter={(value) => `$${value.toLocaleString()}`} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0a0a0a', border: '1px solid #1f1f1f', color: '#d4d4d4' }} 
                  itemStyle={{ fontSize: 12 }}
                  labelStyle={{ fontSize: 11, color: '#737373', marginBottom: 4 }}
                  formatter={(value: any, name: any) => [`$${Number(value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, name]}
                />
                <Legend wrapperStyle={{ fontSize: 11, paddingTop: 10 }} />
                <Line type="monotone" dataKey="netWorth" stroke="#4da6ff" strokeWidth={2} dot={{ r: 3 }} name="Net Worth" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
