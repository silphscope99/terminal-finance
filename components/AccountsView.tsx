import { useState } from 'react';
import { addAccount, deleteAccount } from '../lib/firebase-db';
import { Plus, Trash2 } from 'lucide-react';

export default function AccountsView({ accounts, onRefresh }: any) {
  const [name, setName] = useState('');
  const [type, setType] = useState('asset');
  const [balance, setBalance] = useState('');
  const [invertTransactions, setInvertTransactions] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [message, setMessage] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addAccount(name, type, parseFloat(balance), invertTransactions);
      setName('');
      setType('asset');
      setBalance('');
      setInvertTransactions(false);
      setMessage('');
      onRefresh();
    } catch (error) {
      console.error('Error adding account:', error);
      setMessage('Error adding account: ' + String(error));
    }
  };

  const handleDelete = async (id: string) => {
    if (deletingId === id) {
      try {
        await deleteAccount(id);
        setDeletingId(null);
        setMessage('');
        onRefresh();
      } catch (error) {
        console.error('Error deleting account:', error);
        setMessage('Error deleting account: ' + String(error));
      }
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
        <div className="panel-header">Accounts</div>
        <div className="p-4">
          <form onSubmit={handleAdd} className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
            <div>
              <label className="block text-[10px] text-[#737373] uppercase mb-1">Name</label>
              <input type="text" value={name} onChange={e => setName(e.target.value)} className="bbg-input" required />
            </div>
            <div>
              <label className="block text-[10px] text-[#737373] uppercase mb-1">Type</label>
              <select value={type} onChange={e => setType(e.target.value)} className="bbg-input">
                <option value="asset">Asset (Cash/Bank)</option>
                <option value="liability">Liability (Credit Card)</option>
                <option value="investment">Investment Account</option>
                <option value="real_estate">Real Estate</option>
                <option value="vehicle">Vehicle</option>
                <option value="bullion">Bullion (Gold/Silver)</option>
                <option value="collectable">Collectable</option>
                <option value="loan">Loan</option>
                <option value="mortgage">Mortgage</option>
                <option value="income">Income</option>
                <option value="expense">Expense</option>
                <option value="equity">Equity</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-[#737373] uppercase mb-1">Opening Balance</label>
              <input type="number" step="0.01" value={balance} onChange={e => setBalance(e.target.value)} className="bbg-input" required />
            </div>
            <div className="flex items-center h-[30px] mb-1">
              <label className="flex items-center gap-2 text-[11px] text-[#d4d4d4] uppercase cursor-pointer">
                <input 
                  type="checkbox" 
                  checked={invertTransactions} 
                  onChange={e => setInvertTransactions(e.target.checked)}
                  className="accent-[#ff9900]"
                />
                Invert Amounts
              </label>
            </div>
            <button type="submit" className="bbg-btn bbg-btn-primary w-full flex justify-center items-center gap-1 h-[30px]">
              <Plus size={14} /> ADD ACCOUNT
            </button>
          </form>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">Account Balances</div>
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th className="text-center">Invert</th>
                <th className="text-right">Balance</th>
                <th className="text-right w-16">Actions</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((a: any) => (
                <tr key={a.id}>
                  <td>{a.name}</td>
                  <td className="uppercase text-[10px] text-[#737373]">{a.type}</td>
                  <td className="text-center text-[10px] text-[#737373]">{a.invert_transactions ? 'YES' : 'NO'}</td>
                  <td className={`text-right ${a.balance >= 0 ? 'text-pos' : 'text-neg'}`}>
                    ${Math.abs(a.balance).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="text-right">
                    <button onClick={() => handleDelete(a.id)} className="text-[#f87171] hover:text-red-400" title="Delete Account">
                      {deletingId === a.id ? <span className="text-[10px] font-bold">CONFIRM</span> : <Trash2 size={14} />}
                    </button>
                  </td>
                </tr>
              ))}
              {accounts.length === 0 && (
                <tr>
                  <td colSpan={5} className="text-center py-8 text-[#737373] font-sans text-xs">NO ACCOUNTS FOUND</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
