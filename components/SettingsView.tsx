import { useState, useEffect } from 'react';
import { addCategory, deleteCategory, getUserPreferences, updateUserPreferences, exportAllUserData, wipeAllUserData } from '../lib/firebase-db';
import { Trash2, Plus, Download, AlertTriangle } from 'lucide-react';

export default function SettingsView({ categories, onRefresh }: { categories: any[], onRefresh: () => void }) {
  const [newCatName, setNewCatName] = useState('');
  const [newCatType, setNewCatType] = useState('expense');
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  
  const [budgetAlerts, setBudgetAlerts] = useState(true);
  const [anomalySensitivity, setAnomalySensitivity] = useState(5);
  const [showWipeModal, setShowWipeModal] = useState(false);
  const [wipeConfirmText, setWipeConfirmText] = useState('');

  const isAdmin = true;

  useEffect(() => {
    const loadPrefs = async () => {
      const prefs = await getUserPreferences();
      setBudgetAlerts(prefs.budgetAlerts ?? true);
      setAnomalySensitivity(prefs.anomalySensitivity ?? 5);
    };
    loadPrefs();
  }, []);

  const handleSavePrefs = async (newAlerts: boolean, newSens: number) => {
    setBudgetAlerts(newAlerts);
    setAnomalySensitivity(newSens);
    await updateUserPreferences({ budgetAlerts: newAlerts, anomalySensitivity: newSens });
    setMessage('Preferences saved.');
    setTimeout(() => setMessage(''), 3000);
  };

  const handleExport = async () => {
    setLoading(true);
    try {
      const data = await exportAllUserData();
      if (data) {
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `finance_export_${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        setMessage('Data exported successfully.');
      }
    } catch (e) {
      setMessage('Export failed.');
    }
    setLoading(false);
    setTimeout(() => setMessage(''), 3000);
  };

  const handleWipe = async () => {
    if (wipeConfirmText !== 'DELETE') return;
    setLoading(true);
    try {
      await wipeAllUserData();
      setShowWipeModal(false);
      setWipeConfirmText('');
      setMessage('All data has been wiped.');
      onRefresh();
    } catch (e) {
      setMessage('Failed to wipe data.');
    }
    setLoading(false);
    setTimeout(() => setMessage(''), 3000);
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName) return;
    setLoading(true);
    try {
      await addCategory(newCatName, newCatType);
      setNewCatName('');
      setMessage('');
      onRefresh();
    } catch (error) {
      console.error('Error adding category:', error);
      setMessage('Error adding category: ' + String(error));
    }
    setLoading(false);
  };

  const handleDeleteCategory = async (id: string) => {
    if (deletingId === id) {
      try {
        await deleteCategory(id);
        setDeletingId(null);
        setMessage('');
        onRefresh();
      } catch (error) {
        console.error('Error deleting category:', error);
        setMessage('Error deleting category: ' + String(error));
      }
    } else {
      setDeletingId(id);
      setTimeout(() => setDeletingId(null), 3000);
    }
  };

  return (
    <div className="p-6 space-y-6">
      {message && (
        <div className="bg-[#111] border border-[#ff9900] text-[#ff9900] p-2 text-xs font-mono">
          {message}
        </div>
      )}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-mono font-bold text-[#d4d4d4]">SETTINGS</h2>
      </div>

      <div className="max-w-4xl space-y-6">
        <div className="panel">
          <div className="panel-header">
            <h3 className="font-mono text-[#ff9900] text-xs font-bold tracking-wider">NOTIFICATIONS & ALERTS</h3>
          </div>
          <div className="p-4 space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-[#d4d4d4] font-bold text-sm">Budget Alerts</h4>
                <p className="text-[#a1a1aa] text-xs">Show UI notifications when a category exceeds its monthly budget.</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input 
                  type="checkbox" 
                  className="sr-only peer" 
                  checked={budgetAlerts}
                  onChange={(e) => handleSavePrefs(e.target.checked, anomalySensitivity)}
                />
                <div className="w-11 h-6 bg-[#262626] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[#d4d4d4] after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#ff9900]"></div>
              </label>
            </div>
            
            <div>
              <div className="flex justify-between mb-2">
                <div>
                  <h4 className="text-[#d4d4d4] font-bold text-sm">Anomaly Detection Sensitivity</h4>
                  <p className="text-[#a1a1aa] text-xs">Adjust how aggressive the AI is at flagging anomalous transactions.</p>
                </div>
                <span className="text-[#ff9900] font-mono text-sm">{anomalySensitivity}</span>
              </div>
              <input 
                type="range" 
                min="1" 
                max="10" 
                value={anomalySensitivity}
                onChange={(e) => setAnomalySensitivity(parseInt(e.target.value))}
                onMouseUp={() => handleSavePrefs(budgetAlerts, anomalySensitivity)}
                onTouchEnd={() => handleSavePrefs(budgetAlerts, anomalySensitivity)}
                className="w-full h-2 bg-[#262626] rounded-lg appearance-none cursor-pointer accent-[#ff9900]"
              />
              <div className="flex justify-between text-[10px] text-[#737373] mt-1 font-mono">
                <span>1 (RELAXED)</span>
                <span>10 (STRICT)</span>
              </div>
            </div>
          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <h3 className="font-mono text-[#ff9900] text-xs font-bold tracking-wider">TRANSACTION CATEGORIES</h3>
          </div>
          <div className="p-4">
            <form onSubmit={handleAddCategory} className="flex flex-col sm:flex-row gap-2 mb-4">
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Category Name"
                className="bbg-input flex-1"
                required
              />
              <select
                value={newCatType}
                onChange={(e) => setNewCatType(e.target.value)}
                className="bbg-input w-full sm:w-32"
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
              <button type="submit" disabled={loading} className="bbg-btn bg-[#262626] hover:bg-[#333] flex items-center justify-center gap-1 whitespace-nowrap">
                <Plus size={14} />
                ADD
              </button>
            </form>

            <div className="max-h-96 overflow-y-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>NAME</th>
                    <th>TYPE</th>
                    <th className="text-right">ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((cat) => (
                    <tr key={cat.id}>
                      <td>{cat.name}</td>
                      <td className="capitalize">{cat.type}</td>
                      <td className="text-right">
                        <button
                          onClick={() => handleDeleteCategory(cat.id)}
                          className="text-[#ef4444] hover:text-[#f87171] transition-colors"
                        >
                          {deletingId === cat.id ? <span className="text-[10px] font-bold">CONFIRM</span> : <Trash2 size={14} />}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {categories.length === 0 && (
                    <tr>
                      <td colSpan={3} className="text-center text-[#737373] py-4">No custom categories found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <h3 className="font-mono text-[#ff9900] text-xs font-bold tracking-wider">DATA MANAGEMENT & PORTABILITY</h3>
          </div>
          <div className="p-4 space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-[#d4d4d4] font-bold text-sm">Export All Data</h4>
                <p className="text-[#a1a1aa] text-xs">Download all your transactions, accounts, and portfolio into a JSON file.</p>
              </div>
              <button 
                onClick={handleExport}
                disabled={loading}
                className="bbg-btn bg-[#262626] hover:bg-[#333] flex items-center gap-2"
              >
                <Download size={14} />
                EXPORT JSON
              </button>
            </div>

            {isAdmin && (
              <div className="border border-[#ef4444] rounded-sm p-4 bg-[#1a0f0f]">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-[#ef4444] font-bold text-sm flex items-center gap-2">
                      <AlertTriangle size={16} />
                      Danger Zone: Wipe Data
                    </h4>
                    <p className="text-[#a1a1aa] text-xs mt-1">Permanently delete all your data. This action cannot be undone.</p>
                  </div>
                  <button 
                    onClick={() => setShowWipeModal(true)}
                    className="bbg-btn bg-[#7f1d1d] hover:bg-[#991b1b] text-white border-[#ef4444]"
                  >
                    WIPE DATA
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {showWipeModal && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="bg-[#111] border border-[#ef4444] p-6 max-w-md w-full">
            <h3 className="text-[#ef4444] font-bold text-lg mb-2 flex items-center gap-2">
              <AlertTriangle size={20} />
              WIPE ALL DATA
            </h3>
            <p className="text-[#d4d4d4] text-sm mb-4">
              You are about to permanently delete all accounts, transactions, portfolio items, categories, and budgets. 
              This action <strong>cannot</strong> be undone.
            </p>
            <p className="text-[#a1a1aa] text-xs mb-4">
              Please type <strong className="text-white">DELETE</strong> to confirm.
            </p>
            <input
              type="text"
              value={wipeConfirmText}
              onChange={(e) => setWipeConfirmText(e.target.value)}
              className="bbg-input w-full mb-4 font-mono text-center"
              placeholder="DELETE"
            />
            <div className="flex justify-end gap-2">
              <button 
                onClick={() => {
                  setShowWipeModal(false);
                  setWipeConfirmText('');
                }}
                className="bbg-btn bg-[#262626] hover:bg-[#333]"
              >
                CANCEL
              </button>
              <button 
                onClick={handleWipe}
                disabled={wipeConfirmText !== 'DELETE' || loading}
                className="bbg-btn bg-[#7f1d1d] hover:bg-[#991b1b] text-white disabled:opacity-50 disabled:cursor-not-allowed"
              >
                CONFIRM WIPE
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
