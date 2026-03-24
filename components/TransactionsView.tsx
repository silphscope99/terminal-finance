import { useState, useRef } from 'react';
import { addTransaction, updateTransaction, toggleFlagTransaction, toggleAnomalyTransaction, getUnmappedTransactions, saveMappedTransactions, saveImportedTransactions, matchTransfers, deleteTransaction } from '../lib/firebase-db';
import { Flag, Sparkles, Plus, AlertTriangle, Upload, Link, Trash2, Edit2, Save, X } from 'lucide-react';
import { GoogleGenAI } from '@google/genai';
import * as XLSX from 'xlsx';

export default function TransactionsView({ transactions, accounts, categories, onRefresh }: any) {
  const [date, setDate] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [accountId, setAccountId] = useState('');
  const [category, setCategory] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  
  const [isMapping, setIsMapping] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isMatching, setIsMatching] = useState(false);
  const [message, setMessage] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetForm = () => {
    setDate('');
    setAmount('');
    setDescription('');
    setAccountId('');
    setCategory('');
    setEditingId(null);
  };

  const handleAddOrUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      let result;
      if (editingId) {
        result = await updateTransaction(editingId, date, parseFloat(amount), description, accountId || null, category);
      } else {
        result = await addTransaction(date, parseFloat(amount), description, accountId || null, category);
      }
      
      if (!result.success) {
        setMessage(result.message || 'Error saving transaction');
      } else {
        setMessage('');
        resetForm();
        onRefresh();
      }
    } catch (error) {
      console.error('Error saving transaction:', error);
      setMessage(String(error));
    }
  };

  const handleEditClick = (t: any) => {
    setEditingId(t.id);
    setDate(t.date);
    setAmount(t.amount.toString());
    setDescription(t.description);
    setAccountId(t.account_id ? t.account_id.toString() : '');
    setCategory(t.category || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleMapAI = async () => {
    setIsMapping(true);
    try {
      const unmappedTransactions = await getUnmappedTransactions();
      
      if (unmappedTransactions.length === 0) {
        setMessage('No unmapped transactions found.');
        setIsMapping(false);
        return;
      }

      if (!process.env.NEXT_PUBLIC_GEMINI_API_KEY) {
        setMessage('Gemini API key is missing. Please set it in the environment variables.');
        setIsMapping(false);
        return;
      }
      
      const ai = new GoogleGenAI({ apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY });
      
      const prompt = `
        I have a list of financial transactions. Please categorize them into standard personal finance categories (e.g., Groceries, Rent, Utilities, Salary, Dining Out, Entertainment, Transportation, Healthcare, Shopping, Transfer, Income, Investment).
        Return ONLY a JSON array of objects with 'id' and 'category' fields.
        
        Transactions:
        ${JSON.stringify(unmappedTransactions.map((t: any) => ({ id: t.id, description: t.description, amount: t.amount })))}
      `;
      
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
        }
      });
      
      const text = response.text;
      if (text) {
        const mappings = JSON.parse(text);
        const result = await saveMappedTransactions(mappings);
        if (result.success) {
          setMessage(result.message || 'Success');
          onRefresh();
        } else {
          setMessage(result.error || 'Error saving mapped transactions');
        }
      } else {
        setMessage('Empty response from AI');
      }
    } catch (error) {
      console.error('AI Mapping error:', error);
      setMessage(String(error));
    }
    setIsMapping(false);
  };

  const handleMatchTransfers = async () => {
    setIsMatching(true);
    const result = await matchTransfers();
    setMessage(result.message || 'Transfer matching complete');
    onRefresh();
    setIsMatching(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    if (!accountId) {
      setMessage('Please select an account first before uploading.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    
    setIsUploading(true);
    setMessage('Processing file with AI...');
    
    try {
      if (!process.env.NEXT_PUBLIC_GEMINI_API_KEY) {
        setMessage('Gemini API key is missing.');
        setIsUploading(false);
        return;
      }

      let mimeType = file.type;
      let base64Data = '';
      const buffer = await file.arrayBuffer();
      
      if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
        const workbook = XLSX.read(buffer, { type: 'array' });
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
        const csv = XLSX.utils.sheet_to_csv(firstSheet);
        base64Data = Buffer.from(csv).toString('base64');
        mimeType = 'text/csv';
      } else {
        base64Data = Buffer.from(buffer).toString('base64');
        if (file.name.endsWith('.csv')) mimeType = 'text/csv';
        if (file.name.endsWith('.pdf')) mimeType = 'application/pdf';
      }

      const ai = new GoogleGenAI({ apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY });
      
      const prompt = `
        You are a financial data extraction assistant. 
        Extract all financial transactions from the provided document.
        Also, try to find the statement's ending balance if present.
        Return ONLY a JSON object with the following exact structure:
        {
          "transactions": [
            {
              "date": "YYYY-MM-DD",
              "amount": number (positive for income/credits/deposits, negative for expenses/debits/withdrawals/payments),
              "description": "string"
            }
          ],
          "statement_ending_balance": number or null
        }
        Do not include any other text, markdown formatting, or explanations. Just the JSON object.
      `;
      
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [
          { inlineData: { data: base64Data, mimeType } },
          { text: prompt }
        ],
        config: {
          responseMimeType: "application/json",
        }
      });
      
      const text = response.text;
      if (text) {
        const parsed = JSON.parse(text);
        const result = await saveImportedTransactions(parsed, accountId);        setMessage(result.message || result.error || 'Upload complete. Matching transfers and auto-mapping...');
        
        // Auto-run match transfers and AI auto-map
        await matchTransfers();
        await handleMapAI();
        
        onRefresh();
      } else {
        setMessage('Empty response from AI');
      }
    } catch (error) {
      console.error('AI Import error:', error);
      setMessage(String(error));
    }

    setIsUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDelete = async (id: string) => {
    if (deletingId === id) {
      await deleteTransaction(id);
      if (editingId === id) resetForm();
      setDeletingId(null);
      onRefresh();
    } else {
      setDeletingId(id);
      setTimeout(() => setDeletingId(null), 3000);
    }
  };

  return (
    <div className="space-y-4">
      {message && (
        <div className="bg-[#111] border border-[#ff9900] text-[#ff9900] p-2 text-xs font-mono">
          {message}
        </div>
      )}
      <div className="panel">
        <div className="panel-header flex-col sm:flex-row items-start sm:items-center gap-2">
          <span>{editingId ? 'Edit Transaction' : 'Add Transaction'}</span>
          <div className="flex items-center gap-4">
            <button onClick={handleMatchTransfers} disabled={isMatching} className="text-[#00cc66] hover:text-[#ff9900] flex items-center gap-1 text-[10px]">
              <Link size={12} />
              {isMatching ? 'MATCHING...' : 'MATCH TRANSFERS'}
            </button>
            <button onClick={handleMapAI} disabled={isMapping} className="text-[#4da6ff] hover:text-[#ff9900] flex items-center gap-1 text-[10px]">
              <Sparkles size={12} />
              {isMapping ? 'MAPPING...' : 'AI AUTO-MAP'}
            </button>
          </div>
        </div>
        <div className="p-4">
          <form onSubmit={handleAddOrUpdate} className="grid grid-cols-1 md:grid-cols-7 gap-3 items-end">
            <div>
              <label className="block text-[10px] text-[#737373] uppercase mb-1">Date</label>
              <input type="date" value={date} onChange={e => setDate(e.target.value)} className="bbg-input" />
            </div>
            <div>
              <label className="block text-[10px] text-[#737373] uppercase mb-1">Amount</label>
              <input type="number" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} className="bbg-input" />
            </div>
            <div className="md:col-span-2">
              <label className="block text-[10px] text-[#737373] uppercase mb-1">Description</label>
              <input type="text" value={description} onChange={e => setDescription(e.target.value)} className="bbg-input" />
            </div>
            <div>
              <label className="block text-[10px] text-[#737373] uppercase mb-1">Category</label>
              <input 
                type="text" 
                value={category} 
                onChange={e => setCategory(e.target.value)} 
                className="bbg-input" 
                placeholder="Auto-map if empty" 
                list="category-options"
              />
              <datalist id="category-options">
                {categories?.map((c: any) => (
                  <option key={c.id} value={c.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-[10px] text-[#737373] uppercase mb-1">Account</label>
              <select value={accountId} onChange={e => setAccountId(e.target.value)} className="bbg-input">
                <option value="">Select...</option>
                {accounts.map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
            <div className="flex gap-2">
              <button type="submit" className="bbg-btn bg-[#262626] hover:bg-[#333] flex-1 flex justify-center items-center gap-1 h-[30px]" disabled={!date || !amount || !description}>
                {editingId ? <><Save size={14} /> SAVE</> : <><Plus size={14} /> ADD</>}
              </button>
              {editingId ? (
                <button type="button" onClick={resetForm} className="bbg-btn bg-[#262626] hover:bg-[#333] flex-1 flex justify-center items-center gap-1 h-[30px]">
                  <X size={14} /> CANCEL
                </button>
              ) : (
                <label className={`bbg-btn bg-[#262626] hover:bg-[#333] flex-1 flex justify-center items-center gap-1 h-[30px] cursor-pointer ${isUploading ? 'opacity-50' : ''}`} title="Upload CSV, Excel, or PDF">
                  <Upload size={14} /> IMPORT
                  <input type="file" ref={fileInputRef} onChange={handleFileUpload} className="hidden" accept=".csv,.xlsx,.xls,.pdf" disabled={isUploading} />
                </label>
              )}
            </div>
          </form>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">Transaction Ledger</div>
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Description</th>
                <th>Account</th>
                <th>Category</th>
                <th className="text-right">Amount</th>
                <th className="text-center">Anomaly</th>
                <th className="text-center">Flag</th>
                <th className="text-center w-16">Actions</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((t: any) => (
                <tr key={t.id} className={editingId === t.id ? 'bg-[#1a1a1a]' : ''}>
                  <td>{t.date}</td>
                  <td>
                    {t.description}
                    {t.mapped_by_ai === 1 && <span className="ml-2 text-[10px] text-[#4da6ff]">[AI]</span>}
                  </td>
                  <td>{t.account_name || '-'}</td>
                  <td>{t.category || '-'}</td>
                  <td className={`text-right ${t.amount >= 0 ? 'text-pos' : 'text-neg'}`}>
                    ${Math.abs(t.amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="text-center">
                    <button onClick={async () => { await toggleAnomalyTransaction(t.id, t.is_anomaly); onRefresh(); }} className={`hover:text-[#ff9900] ${t.is_anomaly ? 'text-[#ff9900]' : 'text-[#333]'}`} title="Toggle Anomaly (Exclude from Forecast)">
                      <AlertTriangle size={14} className="mx-auto" />
                    </button>
                  </td>
                  <td className="text-center">
                    <button onClick={async () => { await toggleFlagTransaction(t.id, t.is_flagged); onRefresh(); }} className={`hover:text-[#ff9900] ${t.is_flagged ? 'text-[#ff3333]' : 'text-[#333]'}`}>
                      <Flag size={14} className="mx-auto" />
                    </button>
                  </td>
                  <td className="text-center">
                    <div className="flex items-center justify-center gap-2">
                      <button onClick={() => handleEditClick(t)} className="text-[#4da6ff] hover:text-[#60a5fa]" title="Edit Transaction">
                        <Edit2 size={14} />
                      </button>
                      <button onClick={() => handleDelete(t.id)} className="text-[#f87171] hover:text-red-400" title="Delete Transaction">
                        {deletingId === t.id ? <span className="text-[10px] font-bold">CONFIRM</span> : <Trash2 size={14} />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {transactions.length === 0 && (
                <tr>
                  <td colSpan={8} className="text-center py-8 text-[#737373] font-sans text-xs">NO TRANSACTIONS FOUND</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
