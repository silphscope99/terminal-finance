// lib/local-db.ts

// Helper to fire events when db changes
function emitDbChange() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('db-updated'));
  }
}

export function getDb() {
  if (typeof window === 'undefined') return { accounts: [], transactions: [], portfolio: [], categories: [], budgets: [], preferences: { budgetAlerts: true, anomalySensitivity: 5 } };
  try {
    const data = localStorage.getItem('finance_db');
    if (data) {
      return JSON.parse(data);
    }
  } catch (e) {
    console.error('Failed to parse local storage DB:', e);
  }
  return {
    accounts: [],
    transactions: [],
    portfolio: [],
    categories: [],
    budgets: [],
    preferences: { budgetAlerts: true, anomalySensitivity: 5 }
  };
}

function saveDb(db: any) {
  if (typeof window !== 'undefined') {
    localStorage.setItem('finance_db', JSON.stringify(db));
    emitDbChange();
  }
}

export function generateId() {
  return Math.random().toString(36).substring(2, 15);
}

// CRUD Operations
export async function addAccount(name: string, type: string, opening_balance: number, invert_transactions: boolean = false) {
  const db = getDb();
  db.accounts.push({
    id: generateId(),
    name,
    type,
    balance: opening_balance,
    opening_balance,
    invert_transactions,
    createdAt: new Date().toISOString()
  });
  saveDb(db);
}

export async function deleteAccount(id: string) {
  const db = getDb();
  db.accounts = db.accounts.filter((a: any) => a.id !== id);
  db.transactions = db.transactions.filter((t: any) => t.account_id !== id);
  saveDb(db);
}

export async function recalculateAccountBalance(accountId: string) {
  const db = getDb();
  const account = db.accounts.find((a: any) => a.id === accountId);
  if (!account) return;
  
  const trans = db.transactions.filter((t: any) => t.account_id === accountId);
  let totalTrans = 0;
  for (const t of trans) totalTrans += t.amount;
  
  account.balance = (account.opening_balance || 0) + totalTrans;
  saveDb(db);
}

export async function addTransaction(date: string, amount: number, description: string, account_id: string | null, category: string, is_flagged: boolean = false, is_import: boolean = false) {
  const db = getDb();
  if (is_import) {
    const exists = db.transactions.find((t: any) => t.date === date && t.amount === amount && t.description === description && t.account_id === account_id);
    if (exists) return { success: false, message: 'Duplicate transaction skipped' };
  }

  let finalAmount = amount;
  if (account_id) {
    const account = db.accounts.find((a: any) => a.id === account_id);
    if (account && account.invert_transactions) {
      finalAmount = -finalAmount;
    }
  }

  db.transactions.push({
    id: generateId(),
    date,
    amount: finalAmount,
    description,
    account_id,
    category,
    is_flagged,
    is_anomaly: false,
    mapped_by_ai: false,
    createdAt: new Date().toISOString()
  });
  saveDb(db);

  if (account_id) {
    await recalculateAccountBalance(account_id);
  }
  return { success: true, message: 'Transaction added' };
}

export async function updateTransaction(id: string, date: string, amount: number, description: string, account_id: string | null, category: string) {
  const db = getDb();
  const txIndex = db.transactions.findIndex((t: any) => t.id === id);
  if (txIndex === -1) return { success: false };
  const oldTx = db.transactions[txIndex];

  let finalAmount = amount;
  if (account_id) {
    const account = db.accounts.find((a: any) => a.id === account_id);
    if (account && account.invert_transactions) {
      finalAmount = -finalAmount;
    }
  }

  db.transactions[txIndex] = {
    ...oldTx,
    date,
    amount: finalAmount,
    description,
    account_id,
    category
  };
  saveDb(db);

  if (oldTx.account_id) await recalculateAccountBalance(oldTx.account_id);
  if (account_id && account_id !== oldTx.account_id) await recalculateAccountBalance(account_id);
  
  return { success: true, message: 'Transaction updated' };
}

export async function deleteTransaction(id: string) {
  const db = getDb();
  const tx = db.transactions.find((t: any) => t.id === id);
  if (!tx) return;
  db.transactions = db.transactions.filter((t: any) => t.id !== id);
  saveDb(db);
  if (tx.account_id) await recalculateAccountBalance(tx.account_id);
}

export async function toggleFlagTransaction(id: string, currentFlag: boolean) {
  const db = getDb();
  const tx = db.transactions.find((t: any) => t.id === id);
  if (tx) {
    tx.is_flagged = !currentFlag;
    saveDb(db);
  }
}

export async function toggleAnomalyTransaction(id: string, currentAnomaly: boolean) {
  const db = getDb();
  const tx = db.transactions.find((t: any) => t.id === id);
  if (tx) {
    tx.is_anomaly = !currentAnomaly;
    saveDb(db);
  }
}

export async function getUnmappedTransactions() {
  const db = getDb();
  return db.transactions.filter((t: any) => !t.category);
}

export async function saveMappedTransactions(mappings: any[]): Promise<{ success: boolean; count?: number; message?: string; error?: string }> {
  const db = getDb();
  for (const mapping of mappings) {
    const tx = db.transactions.find((t: any) => t.id === mapping.id);
    if (tx) {
      tx.category = mapping.category;
      tx.mapped_by_ai = true;
    }
  }
  saveDb(db);
  return { success: true, count: mappings.length, message: `Successfully mapped ${mappings.length} transactions.` };
}

export async function saveImportedTransactions(parsed: any, accountId: string): Promise<{ success: boolean; message?: string; error?: string }> {
  const transactions = parsed.transactions || [];
  let added = 0;
  let skipped = 0;
  for (const t of transactions) {
     const res = await addTransaction(t.date, t.amount, t.description, accountId, '', false, true);
     if (res.success) added++;
     else skipped++;
  }

  if (parsed.statement_ending_balance !== null && parsed.statement_ending_balance !== undefined) {
    const db = getDb();
    const account = db.accounts.find((a: any) => a.id === accountId);
    if (account && (!account.opening_balance || account.opening_balance === 0)) {
       const trans = db.transactions.filter((t: any) => t.account_id === accountId);
       let totalTrans = 0;
       trans.forEach((t: any) => totalTrans += t.amount);
       account.opening_balance = parsed.statement_ending_balance - totalTrans;
       saveDb(db);
       await recalculateAccountBalance(accountId);
    }
  }

  return { success: true, message: `Imported ${added} transactions. Skipped ${skipped} duplicates.` };
}

export async function matchTransfers() {
  const db = getDb();
  const transactions = db.transactions.filter((t: any) => t.category !== 'Transfer');
  let matchCount = 0;
  const matchedIds = new Set();

  for (let i = 0; i < transactions.length; i++) {
    if (matchedIds.has(transactions[i].id)) continue;
    for (let j = i + 1; j < transactions.length; j++) {
      if (matchedIds.has(transactions[j].id)) continue;

      const t1 = transactions[i];
      const t2 = transactions[j];

      if (Math.abs(t1.amount) === Math.abs(t2.amount) && t1.amount === -t2.amount) {
        if (t1.account_id !== t2.account_id) {
          const d1 = new Date(t1.date).getTime();
          const d2 = new Date(t2.date).getTime();
          const diffDays = Math.abs(d1 - d2) / (1000 * 60 * 60 * 24);

          if (diffDays <= 5) {
            t1.category = 'Transfer';
            t2.category = 'Transfer';
            matchedIds.add(t1.id);
            matchedIds.add(t2.id);
            matchCount++;
            break;
          }
        }
      }
    }
  }
  if (matchCount > 0) saveDb(db);
  return { success: true, message: `Matched ${matchCount} transfer pairs.` };
}

export async function addPortfolioItem(ticker: string, shares: number) {
  const db = getDb();
  const existing = db.portfolio.find((p: any) => p.ticker === ticker);
  if (existing) {
    existing.shares += shares;
  } else {
    db.portfolio.push({ id: generateId(), ticker, shares, createdAt: new Date().toISOString() });
  }
  saveDb(db);
}

export async function updatePortfolioItem(id: string, shares: number) {
  const db = getDb();
  const item = db.portfolio.find((p: any) => p.id === id);
  if (item) {
    item.shares = shares;
    saveDb(db);
  }
}

export async function removePortfolioItem(id: string) {
  const db = getDb();
  db.portfolio = db.portfolio.filter((p: any) => p.id !== id);
  saveDb(db);
}

export async function addCategory(name: string, type: string) {
  const db = getDb();
  if (db.categories.find((c: any) => c.name === name)) {
    return { success: false, error: 'Category may already exist' };
  }
  db.categories.push({ id: generateId(), name, type, createdAt: new Date().toISOString() });
  saveDb(db);
  return { success: true };
}

export async function deleteCategory(id: string) {
  const db = getDb();
  db.categories = db.categories.filter((c: any) => c.id !== id);
  saveDb(db);
}

export async function getBudgets(month: string) {
  const db = getDb();
  return db.budgets.filter((b: any) => b.month === month);
}

export async function saveBudget(category: string, amount: number, month: string) {
  const db = getDb();
  const existing = db.budgets.find((b: any) => b.category === category && b.month === month);
  if (existing) {
    existing.amount = amount;
  } else {
    db.budgets.push({ id: generateId(), category, amount, month, createdAt: new Date().toISOString() });
  }
  saveDb(db);
}

export async function getUserPreferences() {
  return getDb().preferences;
}

export async function updateUserPreferences(prefs: any) {
  const db = getDb();
  db.preferences = { ...db.preferences, ...prefs };
  saveDb(db);
  return { success: true };
}

export async function exportAllUserData() {
  return getDb();
}

export async function wipeAllUserData() {
  saveDb({
    accounts: [],
    transactions: [],
    portfolio: [],
    categories: [],
    budgets: [],
    preferences: { budgetAlerts: true, anomalySensitivity: 5 }
  });
  return { success: true };
}

export async function getLivePrices(tickers: string[]) {
  if (!tickers || tickers.length === 0) return {};

  const prices: Record<string, number> = {};

  try {
    await Promise.all(tickers.map(async (ticker) => {
      try {
        const res = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${ticker}`, {
          headers: {
            'Accept': '*/*'
          },
          cache: 'no-store'
        });

        if (res.ok) {
          const data = await res.json();
          if (data.chart?.result && data.chart.result.length > 0) {
            prices[ticker] = data.chart.result[0].meta.regularMarketPrice;
          } else {
            prices[ticker] = 0;
          }
        } else {
          prices[ticker] = 0;
        }
      } catch (e) {
        prices[ticker] = 0;
      }
    }));
    return prices;
  } catch (e) {
    console.error('Error fetching live prices:', e);
  }

  const fallback: Record<string, number> = {};
  tickers.forEach(t => fallback[t] = 0);
  return fallback;
}

export function subscribeToDb(callback: (data: any) => void) {
  const handler = () => {
    callback(getDb());
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('db-updated', handler);
  }
  return () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('db-updated', handler);
    }
  };
}

export function getAllData() {
  return getDb();
}
