'use client'

import { useState, useEffect, useMemo } from 'react';
import { Activity, DollarSign, Database, TrendingUp, Search, Clock, Briefcase, Menu, Settings, LineChart, Target, LogOut } from 'lucide-react';
import DashboardView from '@/components/DashboardView';
import TransactionsView from '@/components/TransactionsView';
import AccountsView from '@/components/AccountsView';
import ReportsView from '@/components/ReportsView';
import PortfolioView from '@/components/PortfolioView';
import SettingsView from '@/components/SettingsView';
import ForecastView from '@/components/ForecastView';
import BudgetView from '@/components/BudgetView';
import { calculateFinancialReports } from '../lib/reports';
import { getLivePrices, subscribeToDb, getAllData } from '../lib/firebase-db';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SafeArea } from 'capacitor-plugin-safe-area';

export default function Home() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isDataReady, setIsDataReady] = useState(false);
  const [safeAreaTop, setSafeAreaTop] = useState(0);
  
  const [accounts, setAccounts] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [portfolio, setPortfolio] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [livePrices, setLivePrices] = useState<any>({});
  const [lastUpdate, setLastUpdate] = useState<string>('');

  useEffect(() => {
    const initDevice = async () => {
      try {
        await StatusBar.setOverlaysWebView({ overlay: true });
        await StatusBar.setStyle({ style: Style.Dark });
        const { insets } = await SafeArea.getSafeAreaInsets();
        if (insets && insets.top) {
          setSafeAreaTop(insets.top);
        }
      } catch (e) {
        // Ignore errors if not running natively
      }
    };
    initDevice();

    const updateState = (data: any) => {
      setAccounts(data.accounts || []);
      setTransactions(data.transactions || []);
      setPortfolio(data.portfolio || []);
      setCategories(data.categories || []);
      setLastUpdate(new Date().toISOString().replace('T', ' ').substring(0, 19));
      setIsDataReady(true);
    };

    updateState(getAllData());

    const unsubscribe = subscribeToDb((data) => {
      updateState(data);
    });

    return () => unsubscribe();
  }, []);

  const reports = useMemo(() => {
    return calculateFinancialReports(transactions, accounts);
  }, [transactions, accounts]);

  useEffect(() => {
    const fetchPrices = async () => {
      if (portfolio.length > 0) {
        const tickers = portfolio.map((p: any) => p.ticker);
        const prices = await getLivePrices(tickers);
        setLivePrices(prices);
      }
    };
    fetchPrices();
  }, [portfolio]);

  useEffect(() => {
    Promise.resolve().then(() => {
      if (window.innerWidth >= 768) {
        setIsSidebarOpen(true);
      }
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) {
        switch(e.key) {
          case '1': e.preventDefault(); setActiveTab('dashboard'); break;
          case '2': e.preventDefault(); setActiveTab('transactions'); break;
          case '3': e.preventDefault(); setActiveTab('accounts'); break;
          case '4': e.preventDefault(); setActiveTab('reports'); break;
          case '5': e.preventDefault(); setActiveTab('portfolio'); break;
          case '6': e.preventDefault(); setActiveTab('forecast'); break;
          case '7': e.preventDefault(); setActiveTab('budget'); break;
          case '8': e.preventDefault(); setActiveTab('settings'); break;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  if (!isDataReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#000000]">
        <div className="text-[#ff9900] font-mono text-sm animate-pulse">INITIALIZING...</div>
      </div>
    );
  }

  const tabs = [
    { id: 'dashboard', key: '1', label: 'DASHBOARD', icon: <Activity size={14} /> },
    { id: 'transactions', key: '2', label: 'TRANSACTIONS', icon: <DollarSign size={14} /> },
    { id: 'accounts', key: '3', label: 'ACCOUNTS', icon: <Database size={14} /> },
    { id: 'reports', key: '4', label: 'REPORTS', icon: <TrendingUp size={14} /> },
    { id: 'portfolio', key: '5', label: 'PORTFOLIO', icon: <Briefcase size={14} /> },
    { id: 'forecast', key: '6', label: 'FORECAST', icon: <LineChart size={14} /> },
    { id: 'budget', key: '7', label: 'BUDGET', icon: <Target size={14} /> },
    { id: 'settings', key: '8', label: 'SETTINGS', icon: <Settings size={14} /> },
  ];

  return (
    <div className="h-[100dvh] flex flex-col bg-black text-[#d4d4d4] font-sans" style={{ paddingTop: `${Math.max(safeAreaTop, 0)}px` }}>
      {/* Top Command Bar */}
      <div className="h-10 bg-[#141414] border-b border-[#1f1f1f] flex items-center px-4 shrink-0 justify-between">
        <div className="flex items-center gap-4">
          <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="text-[#737373] hover:text-[#d4d4d4] transition-colors">
            <Menu size={16} />
          </button>
          <div className="flex items-center gap-2 text-[#ff9900] font-mono text-xs font-bold">
            <span>SANDTECH</span>
            <span className="text-[#737373] hidden sm:inline">-</span>
            <span className="hidden sm:inline">FINANCE DIVISION</span>
          </div>
        </div>
        <div className="flex items-center gap-4 text-xs font-mono text-[#737373]">
          <div className="flex items-center gap-1">
            <Clock size={12} />
            <span className="hidden sm:inline">{lastUpdate || 'LOADING...'}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden relative">
        {/* Mobile Overlay */}
        {isSidebarOpen && (
          <div 
            className="md:hidden fixed inset-0 bg-black/50 z-40" 
            onClick={() => setIsSidebarOpen(false)}
          />
        )}
        
        {/* Left Function Rail */}
        <div className={`
          absolute md:relative z-50 h-full
          bg-[#0a0a0a] border-r border-[#1f1f1f] flex flex-col shrink-0 transition-all duration-300 ease-in-out overflow-hidden 
          ${isSidebarOpen ? 'w-48' : 'w-0 border-r-0'}
        `}>
          <div className="p-2 text-[10px] text-[#737373] uppercase font-bold tracking-wider border-b border-[#1f1f1f] whitespace-nowrap">
            Functions
          </div>
          <nav className="flex-1 py-2">
            {tabs.map(tab => (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  if (window.innerWidth < 768) setIsSidebarOpen(false);
                }}
                className={`w-full flex items-center px-3 py-2 text-left text-xs transition-colors whitespace-nowrap ${
                  activeTab === tab.id 
                    ? 'bg-[#1a1a1a] border-l-2 border-[#ff9900] text-[#d4d4d4]' 
                    : 'border-l-2 border-transparent text-[#a1a1aa] hover:bg-[#111] hover:text-[#d4d4d4]'
                }`}
              >
                <span className="text-[#4da6ff] font-mono w-8">{tab.key}</span>
                <span className="font-semibold">{tab.label}</span>
              </button>
            ))}
          </nav>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 p-4 overflow-y-auto bg-[#000000]">
          <div className="max-w-7xl mx-auto">
            {activeTab === 'dashboard' && <DashboardView accounts={accounts} transactions={transactions} reports={reports} portfolio={portfolio} livePrices={livePrices} />}
            {activeTab === 'transactions' && <TransactionsView transactions={transactions} accounts={accounts} categories={categories} onRefresh={() => {}} />}
            {activeTab === 'accounts' && <AccountsView accounts={accounts} onRefresh={() => {}} />}
            {activeTab === 'reports' && <ReportsView reports={reports} portfolio={portfolio} livePrices={livePrices} />}
            {activeTab === 'portfolio' && <PortfolioView portfolio={portfolio} livePrices={livePrices} onRefresh={() => {}} />}
            {activeTab === 'forecast' && <ForecastView reports={reports} />}
            {activeTab === 'budget' && <BudgetView reports={reports} categories={categories} onRefresh={() => {}} />}
            {activeTab === 'settings' && <SettingsView categories={categories} onRefresh={() => {}} />}
          </div>
        </div>
      </div>
    </div>
  );
}
