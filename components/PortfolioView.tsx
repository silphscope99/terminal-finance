import { useState } from 'react';
import { addPortfolioItem, removePortfolioItem, updatePortfolioItem } from '../lib/firebase-db';
import { Plus, Trash2, Edit2 } from 'lucide-react';

export default function PortfolioView({ portfolio, livePrices, onRefresh }: any) {
  const [ticker, setTicker] = useState('');
  const [shares, setShares] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editShares, setEditShares] = useState('');
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [message, setMessage] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addPortfolioItem(ticker.toUpperCase(), parseFloat(shares));
      setTicker('');
      setShares('');
      setMessage('');
      onRefresh();
    } catch (error) {
      console.error('Error adding portfolio item:', error);
      setMessage('Error adding portfolio item: ' + String(error));
    }
  };

  const handleRemove = async (id: string) => {
    if (removingId === id) {
      try {
        await removePortfolioItem(id);
        setRemovingId(null);
        setMessage('');
        onRefresh();
      } catch (error) {
        console.error('Error removing portfolio item:', error);
        setMessage('Error removing portfolio item: ' + String(error));
      }
    } else {
      setRemovingId(id);
      setTimeout(() => setRemovingId(null), 3000);
    }
  };

  const startEdit = (id: string, currentShares: number) => {
    setEditingId(id);
    setEditShares(currentShares.toString());
  };

  const saveEdit = async (id: string) => {
    const newShares = parseFloat(editShares);
    if (!isNaN(newShares) && newShares >= 0) {
      try {
        await updatePortfolioItem(id, newShares);
        setEditingId(null);
        setMessage('');
        onRefresh();
      } catch (error) {
        console.error('Error updating portfolio item:', error);
        setMessage('Error updating portfolio item: ' + String(error));
      }
    }
  };

  const totalValue = portfolio.reduce((sum: number, item: any) => {
    const price = livePrices[item.ticker] || 0;
    return sum + (price * item.shares);
  }, 0);

  return (
    <div className="space-y-4">
      {message && (
        <div className="bg-[#111] border border-[#ff9900] text-[#ff9900] p-2 text-xs font-mono">
          {message}
        </div>
      )}
      <div className="panel">
        <div className="panel-header">Add Portfolio Asset</div>
        <div className="p-4">
          <form onSubmit={handleAdd} className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-[10px] text-[#737373] uppercase mb-1">Ticker Symbol</label>
              <input type="text" value={ticker} onChange={e => setTicker(e.target.value)} className="bbg-input" placeholder="e.g., AAPL" required />
            </div>
            <div>
              <label className="block text-[10px] text-[#737373] uppercase mb-1">Shares</label>
              <input type="number" step="any" value={shares} onChange={e => setShares(e.target.value)} className="bbg-input" required />
            </div>
            <button type="submit" className="bbg-btn bbg-btn-primary w-full flex justify-center items-center gap-1 h-[30px]">
              <Plus size={14} /> ADD ASSET
            </button>
          </form>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <span>Holdings</span>
          <span className="text-[#00cc66]">Total Value: ${totalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Ticker</th>
                <th className="text-right">Shares</th>
                <th className="text-right">Live Price</th>
                <th className="text-right">Total Value</th>
                <th className="text-center">Action</th>
              </tr>
            </thead>
            <tbody>
              {portfolio.map((p: any) => {
                const price = livePrices[p.ticker] || 0;
                const value = price * p.shares;
                return (
                  <tr key={p.id}>
                    <td className="font-bold text-[#4da6ff]">{p.ticker}</td>
                    <td className="text-right">
                      {editingId === p.id ? (
                        <input type="number" step="any" value={editShares} onChange={e => setEditShares(e.target.value)} className="bbg-input w-20 text-right" autoFocus />
                      ) : (
                        p.shares
                      )}
                    </td>
                    <td className="text-right">${price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className="text-right text-pos">${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td className="text-center flex justify-center gap-3">
                      {editingId === p.id ? (
                        <button onClick={() => saveEdit(p.id)} className="text-[#00cc66] hover:text-[#ff9900] text-[10px] font-bold" title="Save">
                          SAVE
                        </button>
                      ) : (
                        <button onClick={() => startEdit(p.id, p.shares)} className="text-[#4da6ff] hover:text-[#ff9900]" title="Edit Shares">
                          <Edit2 size={14} />
                        </button>
                      )}
                      <button onClick={() => handleRemove(p.id)} className="text-[#ff3333] hover:text-[#ff9900]" title="Remove Asset">
                        {removingId === p.id ? <span className="text-[10px] font-bold">CONFIRM</span> : <Trash2 size={14} />}
                      </button>
                    </td>
                  </tr>
                );
              })}
              {portfolio.length === 0 && (
                <tr>
                  <td colSpan={5} className="text-center py-8 text-[#737373] font-sans text-xs">NO ASSETS FOUND</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
