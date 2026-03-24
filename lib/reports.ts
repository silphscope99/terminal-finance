export function calculateFinancialReports(transactions: any[], accounts: any[]) {
  // Available Months
  const monthsSet = new Set<string>();
  transactions.forEach(t => {
    if (t.date) {
      monthsSet.add(t.date.substring(0, 7));
    }
  });
  const availableMonths = Array.from(monthsSet).sort().reverse();

  // Income Statement (Income vs Expenses)
  const incomeStatementMap: Record<string, Record<string, number>> = {};
  transactions.forEach(t => {
    if (t.category && t.category !== 'Transfer') {
      const month = t.date.substring(0, 7);
      if (!incomeStatementMap[t.category]) incomeStatementMap[t.category] = {};
      if (!incomeStatementMap[t.category][month]) incomeStatementMap[t.category][month] = 0;
      incomeStatementMap[t.category][month] += t.amount;
    }
  });
  
  const incomeStatement = [];
  for (const category in incomeStatementMap) {
    for (const month in incomeStatementMap[category]) {
      incomeStatement.push({
        category,
        month,
        total: incomeStatementMap[category][month]
      });
    }
  }
  incomeStatement.sort((a, b) => b.total - a.total);

  // Balance Sheet (Assets vs Liabilities)
  const balanceSheetMap: Record<string, number> = {};
  const validTypes = ['asset', 'liability', 'bullion', 'collectable', 'real_estate', 'vehicle', 'investment', 'mortgage', 'loan'];
  accounts.forEach(a => {
    if (validTypes.includes(a.type)) {
      if (!balanceSheetMap[a.type]) balanceSheetMap[a.type] = 0;
      balanceSheetMap[a.type] += a.balance;
    }
  });
  const balanceSheet = Object.keys(balanceSheetMap).map(type => ({
    type,
    total: balanceSheetMap[type]
  }));

  // Cash Flow (Monthly trend)
  const cashFlowMap: Record<string, { income: number, expenses: number }> = {};
  transactions.forEach(t => {
    const month = t.date.substring(0, 7);
    if (!cashFlowMap[month]) cashFlowMap[month] = { income: 0, expenses: 0 };
    
    if (t.category !== 'Transfer') {
      if (t.amount > 0) {
        cashFlowMap[month].income += t.amount;
      } else if (t.amount < 0) {
        cashFlowMap[month].expenses += Math.abs(t.amount);
      }
    }
  });
  const cashFlow = Object.keys(cashFlowMap).map(month => ({
    month,
    income: cashFlowMap[month].income,
    expenses: cashFlowMap[month].expenses
  })).sort((a, b) => a.month.localeCompare(b.month));

  // Forecasting (Exclude anomalies)
  const historicalDataMap: Record<string, { income: number, expenses: number }> = {};
  transactions.forEach(t => {
    if (!t.is_anomaly) {
      const month = t.date.substring(0, 7);
      if (!historicalDataMap[month]) historicalDataMap[month] = { income: 0, expenses: 0 };
      
      if (t.category !== 'Transfer') {
        if (t.amount > 0) {
          historicalDataMap[month].income += t.amount;
        } else if (t.amount < 0) {
          historicalDataMap[month].expenses += Math.abs(t.amount);
        }
      }
    }
  });
  const historicalData = Object.keys(historicalDataMap).map(month => ({
    month,
    income: historicalDataMap[month].income,
    expenses: historicalDataMap[month].expenses
  })).sort((a, b) => a.month.localeCompare(b.month));

  let forecast: any[] = [];
  if (historicalData.length > 0) {
    const avgIncome = historicalData.reduce((sum, row) => sum + row.income, 0) / historicalData.length;
    const avgExpenses = historicalData.reduce((sum, row) => sum + row.expenses, 0) / historicalData.length;
    
    const lastMonthStr = historicalData[historicalData.length - 1].month;
    let [year, month] = lastMonthStr.split('-').map(Number);
    
    for (let i = 1; i <= 3; i++) {
      month++;
      if (month > 12) {
        month = 1;
        year++;
      }
      const nextMonthStr = `${year}-${month.toString().padStart(2, '0')} (FCST)`;
      forecast.push({
        month: nextMonthStr,
        income: avgIncome,
        expenses: avgExpenses
      });
    }
  }

  // Cash Flow Statement Details
  const inflowsMap: Record<string, Record<string, number>> = {};
  const outflowsMap: Record<string, Record<string, number>> = {};
  
  transactions.forEach(t => {
    if (t.category && t.category !== 'Transfer') {
      const month = t.date.substring(0, 7);
      if (t.amount > 0) {
        if (!inflowsMap[t.category]) inflowsMap[t.category] = {};
        if (!inflowsMap[t.category][month]) inflowsMap[t.category][month] = 0;
        inflowsMap[t.category][month] += t.amount;
      } else if (t.amount < 0) {
        if (!outflowsMap[t.category]) outflowsMap[t.category] = {};
        if (!outflowsMap[t.category][month]) outflowsMap[t.category][month] = 0;
        outflowsMap[t.category][month] += t.amount;
      }
    }
  });

  const inflows = [];
  for (const category in inflowsMap) {
    for (const month in inflowsMap[category]) {
      inflows.push({ category, month, total: inflowsMap[category][month] });
    }
  }
  inflows.sort((a, b) => b.total - a.total);

  const outflows = [];
  for (const category in outflowsMap) {
    for (const month in outflowsMap[category]) {
      outflows.push({ category, month, total: outflowsMap[category][month] });
    }
  }
  outflows.sort((a, b) => a.total - b.total); // Ascending for negative numbers

  const cashFlowDetails = { inflows, outflows };

  return { incomeStatement, balanceSheet, cashFlow, forecast, cashFlowDetails, availableMonths };
}
