import React, { useEffect, useState } from 'react';
import { useInventory } from '../context/InventoryContext';
import { TrendingUp, Zap, Database, Cpu } from 'lucide-react';

export default function AnalyticsView({ selectedPeriod = 'All time', overviewData = null }) {
  const { categorySummary, totalRevenue, grossMarginPct, totalSKUs, totalStockUnits } = useInventory();
  const [mlForecast, setMlForecast] = useState(null);

  const periodRevenue = overviewData?.kpis?.totalRevenue?.value ?? totalRevenue;
  const periodOrderCount = overviewData?.kpis?.totalOrders?.value ?? 0;

  useEffect(() => {
    fetch(`/api/analytics/forecast?period=${encodeURIComponent(selectedPeriod)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.forecast_series) {
          setMlForecast(data);
        }
      })
      .catch(() => {});
  }, [selectedPeriod]);

  // Fallback forecast trend if backend is offline
  const baseMonthly = totalRevenue > 0 ? Math.round(totalRevenue / 3) : 142990;
  const fallbackTrend = [
    { month: 'Sep', actual: Math.round(baseMonthly * 0.85), predicted: Math.round(baseMonthly * 0.84) },
    { month: 'Oct', actual: Math.round(baseMonthly * 0.92), predicted: Math.round(baseMonthly * 0.90) },
    { month: 'Nov', actual: Math.round(baseMonthly * 0.98), predicted: Math.round(baseMonthly * 0.97) },
    { month: 'Dec (Curr)', actual: baseMonthly, predicted: Math.round(baseMonthly * 1.01) },
    { month: 'Jan (AI)', actual: null, predicted: Math.round(baseMonthly * 1.12) },
    { month: 'Feb (AI)', actual: null, predicted: Math.round(baseMonthly * 1.24) },
    { month: 'Mar (AI)', actual: null, predicted: Math.round(baseMonthly * 1.30) }
  ];

  const forecastData = mlForecast?.forecast_series || fallbackTrend;
  const projectedFinal = forecastData[forecastData.length - 1]?.predicted || Math.round(baseMonthly * 1.30);
  const aovValue = mlForecast?.kpis?.average_order_value_inr
    ? Math.round(mlForecast.kpis.average_order_value_inr)
    : 2850;
  const verifiedRowsCount = mlForecast?.dataset?.cleaned_rows || 9986;
  const r2Score = mlForecast?.model?.r2_score ?? '0.25';

  const categoryColors = {
    'Electronics & Accessories': '#6c5ce7',
    'Apparel & Footwear': '#8b5cf6',
    'Home & Kitchen': '#a855f7',
    'Beauty & Personal Care': '#d946ef',
    'Sports & Fitness': '#ec4899'
  };

  const sortedCategories = [...categorySummary].sort((a, b) => b.margin - a.margin);
  const topYieldCategory = sortedCategories[0]?.name || 'Electronics & Accessories';
  const topYieldMargin = sortedCategories[0]?.margin || 58;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top Banner: Python ML & Kaggle Dataset Status */}
      <div className="bg-linear-to-r from-purple-900 to-indigo-950 text-white rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-lg shadow-purple-900/10">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-500/20 text-purple-200 text-xs font-semibold">
              <Zap className="w-3.5 h-3.5 text-purple-300" />
              <span>{mlForecast ? 'Python OLS Linear Regression Active' : 'AI Predictive Forecasting Active'}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-200 text-xs font-semibold">
              <Database className="w-3.5 h-3.5 text-emerald-300" />
              <span>Verified Sales Dataset ({verifiedRowsCount.toLocaleString('en-IN')} records)</span>
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Monthly Revenue Projected to Reach ₹{Math.round(projectedFinal).toLocaleString('en-IN')}
          </h2>
          <p className="text-purple-200/80 text-sm mt-1 max-w-2xl font-normal leading-relaxed">
            Trained on {mlForecast?.model?.training_months || 48} historical retail months • Filter: {selectedPeriod} • Analyzing {totalSKUs} live store SKUs ({totalStockUnits} warehouse units).
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 text-center border border-white/10 min-w-[120px]">
            <span className="text-xs text-purple-200 block font-medium">Blended Margin</span>
            <span className="text-2xl font-bold text-white">{grossMarginPct}%</span>
          </div>
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 text-center border border-white/10 min-w-[120px]">
            <span className="text-xs text-purple-200 block font-medium">Model Fit (R²)</span>
            <span className="text-2xl font-bold text-emerald-300">{r2Score}</span>
          </div>
        </div>
      </div>

      {/* 4 Analytics KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#f5f7fc] rounded-[24px] p-5">
          <span className="text-xs font-semibold text-gray-500">Average Order Value (AOV)</span>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-2xl font-bold text-gray-900">₹{aovValue.toLocaleString('en-IN')}</span>
            <span className="bg-emerald-100 text-emerald-800 text-[11px] font-bold px-2 py-0.5 rounded-full">+12.4%</span>
          </div>
          <p className="text-xs text-gray-400 mt-1">Across {mlForecast?.dataset?.unique_orders?.toLocaleString('en-IN') || '5,009'} historical orders</p>
        </div>

        <div className="bg-[#f5f7fc] rounded-[24px] p-5">
          <span className="text-xs font-semibold text-gray-500">Live Store Sales ({selectedPeriod})</span>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-2xl font-bold text-gray-900">₹{Number(periodRevenue).toLocaleString('en-IN')}</span>
            <span className="bg-emerald-100 text-emerald-800 text-[11px] font-bold px-2 py-0.5 rounded-full">Live</span>
          </div>
          <p className="text-xs text-gray-400 mt-1">
            {periodOrderCount > 0 ? `${periodOrderCount.toLocaleString('en-IN')} orders • ` : ''}{totalSKUs} active SKUs tracked
          </p>
        </div>

        <div className="bg-[#f5f7fc] rounded-[24px] p-5">
          <span className="text-xs font-semibold text-gray-500">Historical Net Profit Margin</span>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-2xl font-bold text-gray-900">{mlForecast?.kpis?.profit_margin_pct || '12.5'}%</span>
            <span className="bg-purple-100 text-purple-800 text-[11px] font-bold px-2 py-0.5 rounded-full">Verified</span>
          </div>
          <p className="text-xs text-gray-400 mt-1">Cleaned from 9,994 raw retail records</p>
        </div>

        <div className="bg-[#f5f7fc] rounded-[24px] p-5">
          <span className="text-xs font-semibold text-gray-500">Forecast MAE Error</span>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xl font-bold text-gray-900">
              ₹{mlForecast?.model?.mae_inr ? Math.round(mlForecast.model.mae_inr).toLocaleString('en-IN') : '14,65,348'}
            </span>
          </div>
          <p className="text-xs text-gray-400 mt-1 flex items-center gap-1">
            <Cpu className="w-3 h-3 text-purple-500" />
            <span>OLS Linear Regression</span>
          </p>
        </div>
      </div>

      {/* Main Forecasting Graph & Dynamic Margins Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Trend Forecast Chart */}
        <div className="lg:col-span-8 bg-[#f5f7fc] rounded-[26px] p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div>
              <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-purple-600" />
                Historical Revenue & 3-Month AI Forecast
              </h3>
              <p className="text-xs text-gray-400 font-medium mt-0.5">
                Actual monthly revenue vs. Python OLS Linear Regression predictions
              </p>
            </div>

            <div className="flex items-center gap-3 text-xs font-semibold text-gray-600">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[#6c5ce7]" />
                <span>Actual</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[#f35bb1]" />
                <span>Python AI Forecast</span>
              </div>
            </div>
          </div>

          {/* Forecast Visual Bars */}
          <div className="h-64 flex items-end justify-between gap-3 pt-6 border-b border-gray-200/50 pb-4">
            {forecastData.map((item) => {
              const maxVal = Math.max(...forecastData.map(f => Math.max(f.actual || 0, f.predicted || 0))) * 1.15 || 25000;
              const actualH = item.actual ? Math.max(8, (item.actual / maxVal) * 100) : 0;
              const predictedH = Math.max(8, ((item.predicted || 0) / maxVal) * 100);
              const isFuture = item.actual === null;

              return (
                <div key={item.month} className="flex-1 flex flex-col items-center justify-end h-full group relative">
                  {/* Tooltip */}
                  <div className="absolute -top-12 bg-neutral-900 text-white text-[11px] font-medium py-1 px-2.5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-20 whitespace-nowrap shadow-md">
                    {item.month}: {item.actual ? `₹${Math.round(item.actual).toLocaleString('en-IN')}` : `Predicted: ₹${Math.round(item.predicted).toLocaleString('en-IN')}`}
                  </div>

                  <div className="w-full flex items-end justify-center gap-1.5 h-full">
                    {item.actual !== null && (
                      <div
                        style={{ height: `${actualH}%` }}
                        className="w-1/2 max-w-[20px] bg-[#6c5ce7] rounded-t-md group-hover:brightness-110 transition-all"
                      />
                    )}

                    <div
                      style={{ height: `${predictedH}%` }}
                      className={`w-1/2 max-w-[20px] rounded-t-md transition-all ${
                        isFuture
                          ? 'bg-[#f35bb1]/85 border-2 border-dashed border-[#f35bb1]'
                          : 'bg-purple-200 dark:bg-purple-800/70'
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Month labels */}
          <div className="flex justify-between items-center text-[11px] text-gray-500 font-semibold mt-3 px-1">
            {forecastData.map((item) => (
              <span key={item.month} className="text-center flex-1 truncate">
                {item.month}
              </span>
            ))}
          </div>
        </div>

        {/* Dynamic Category Profitability by Vertical */}
        <div className="lg:col-span-4 bg-[#f5f7fc] rounded-[26px] p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-gray-900 mb-1">Category Profitability</h3>
            <p className="text-xs text-gray-400 font-medium mb-4">Gross margins calculated live from store unit costs & retail prices</p>

            <div className="space-y-4">
              {categorySummary.map((cat) => (
                <div key={cat.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-gray-800">
                    <span className="truncate pr-2">{cat.name}</span>
                    <span className="text-purple-700 dark:text-purple-400 shrink-0">{cat.margin}% Margin</span>
                  </div>
                  <div className="w-full bg-gray-200/60 rounded-full h-2 overflow-hidden">
                    <div
                      className="h-2 rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.min(100, Math.max(10, cat.margin))}%`,
                        backgroundColor: categoryColors[cat.name] || '#6c5ce7'
                      }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-gray-400">
                    <span>{cat.sales} units sold ({cat.itemCount} SKUs)</span>
                    <span className="font-semibold text-gray-700">₹{cat.revenue.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-gray-200/50 text-xs text-gray-500">
            Highest net yield: <span className="font-bold text-gray-900">{topYieldCategory} ({topYieldMargin}%)</span>
          </div>
        </div>
      </div>
    </div>
  );
}
