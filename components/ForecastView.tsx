import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';

export default function ForecastView({ reports }: { reports: any }) {
  const { forecast } = reports;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-mono font-bold text-[#d4d4d4]">CASH FLOW FORECAST</h2>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h3 className="font-mono text-[#ff9900] text-xs font-bold tracking-wider">6-MONTH PROJECTION</h3>
        </div>
        <div className="p-4 h-96" style={{ minHeight: 0 }}>
          {forecast && forecast.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
              <LineChart data={forecast}>
                <CartesianGrid strokeDasharray="3 3" stroke="#262626" />
                <XAxis dataKey="month" stroke="#737373" tick={{ fill: '#737373', fontSize: 12 }} />
                <YAxis stroke="#737373" tick={{ fill: '#737373', fontSize: 12 }} tickFormatter={(value) => `$${value.toLocaleString()}`} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#141414', border: '1px solid #262626', borderRadius: '4px' }}
                  itemStyle={{ color: '#d4d4d4' }}
                  formatter={(value: any, name: any) => [`$${Number(value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, name]}
                />
                <Legend wrapperStyle={{ fontSize: '12px', color: '#737373' }} />
                <Line type="monotone" dataKey="income" name="Projected Income" stroke="#00cc66" strokeWidth={2} strokeDasharray="5 5" dot={{ r: 4, fill: '#00cc66' }} activeDot={{ r: 6 }} />
                <Line type="monotone" dataKey="expenses" name="Projected Expenses" stroke="#ff3333" strokeWidth={2} strokeDasharray="5 5" dot={{ r: 4, fill: '#ff3333' }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-full text-[#737373] text-sm font-mono">
              Insufficient data for forecasting.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
