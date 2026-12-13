import React, { useState, useEffect } from 'react';

export default function SalesAnalyticsChart({ data = [] }) {
  const defaultData = [
    { date: '12 Aug', label: 'August, 12', sold: 88, returns: 14 },
    { date: '13 Aug', label: 'August, 13', sold: 95, returns: 10 },
    { date: '14 Aug', label: 'August, 14', sold: 104, returns: 12 },
    { date: '15 Aug', label: 'August, 15', sold: 78, returns: 12 },
    { date: '16 Aug', label: 'August, 16', sold: 50, returns: 8 },
    { date: '17 Aug', label: 'August, 17', sold: 82, returns: 11 },
    { date: '18 Aug', label: 'August, 18', sold: 92, returns: 15 },
    { date: '19 Aug', label: 'August, 19', sold: 58, returns: 9 },
  ];

  const chartData = Array.isArray(data) && data.length > 0 ? data : defaultData;
  const [activeItem, setActiveItem] = useState(chartData[Math.min(2, chartData.length - 1)]);

  useEffect(() => {
    if (chartData.length > 0) {
      setActiveItem(chartData[chartData.length - 1]);
    }
  }, [data]);

  const rawMax = Math.max(10, ...chartData.map((d) => (Number(d.sold) || 0) + (Number(d.returns) || 0)));
  const maxY = Math.ceil(rawMax * 1.15);
  const step = Math.max(1, Math.round(maxY / 5));
  const yTicks = [maxY, step * 4, step * 3, step * 2, step, 0];

  // Evenly space up to 6 X-axis labels dynamically from chartData
  const xLabels = chartData.length <= 6
    ? chartData
    : chartData.filter((_, i) => i === 0 || i === chartData.length - 1 || i % Math.ceil(chartData.length / 5) === 0);

  return (
    <div className="bg-[#f5f7fc] rounded-[26px] p-5 flex flex-col justify-between transition-all hover:shadow-sm">
      {/* Header & Legend */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
        <h3 className="text-base font-bold text-gray-900">Sales Analytics</h3>

        {/* Legend */}
        <div className="flex items-center gap-4 text-xs font-semibold text-gray-700">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#6c5ce7]" />
            <span>Products sold</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#f35bb1]" />
            <span>Product returns</span>
          </div>
        </div>
      </div>

      {/* Main Chart Area */}
      <div className="flex gap-3 items-stretch relative h-56 pt-2">
        {/* Y Axis Ticks */}
        <div className="flex flex-col justify-between items-end text-[11px] text-gray-400 font-medium pb-6 select-none pr-1 min-w-[28px]">
          {yTicks.map((tick, i) => (
            <span key={i}>{tick}</span>
          ))}
        </div>

        {/* Chart Bars Grid */}
        <div className="flex-1 flex flex-col justify-between relative">
          {/* Subtle horizontal grid lines */}
          <div className="absolute inset-x-0 inset-y-0 flex flex-col justify-between pointer-events-none pb-6">
            {yTicks.map((_, i) => (
              <div key={i} className="border-b border-gray-200/40 w-full" />
            ))}
          </div>

          {/* Bars Container */}
          <div className="h-full flex items-end justify-between gap-1.5 sm:gap-2 px-1 relative z-10 pb-6">
            {chartData.map((item) => {
              const soldVal = Number(item.sold) || 0;
              const retVal = Number(item.returns) || 0;
              const soldHeight = Math.max(4, (soldVal / maxY) * 100);
              const returnHeight = retVal > 0 ? Math.max(2, (retVal / maxY) * 100) : 0;
              const isSelected = activeItem?.date === item.date;

              return (
                <div
                  key={item.date}
                  className="flex-1 flex flex-col items-center group relative cursor-pointer h-full justify-end"
                  onMouseEnter={() => setActiveItem(item)}
                >
                  {isSelected && (
                    <div className="absolute -top-14 left-1/2 -translate-x-1/2 bg-[#18181b] text-white text-[11px] font-medium py-2 px-3 rounded-xl shadow-xl z-30 whitespace-nowrap animate-fade-in pointer-events-none">
                      <div className="font-bold text-gray-200 text-xs mb-1">
                        {item.label || item.date}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-[#6c5ce7]" />
                        <span>Sold {soldVal}</span>
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="w-2 h-2 rounded-full bg-[#f35bb1]" />
                        <span>Return {retVal}</span>
                      </div>
                      <div className="w-2 h-2 bg-[#18181b] rotate-45 absolute -bottom-1 left-1/2 -translate-x-1/2" />
                    </div>
                  )}

                  {/* Stacked Bar */}
                  <div className="w-full max-w-[18px] h-full flex flex-col justify-end transition-transform duration-200 group-hover:scale-y-105">
                    {returnHeight > 0 && (
                      <div
                        style={{ height: `${returnHeight}%` }}
                        className="w-full bg-[#f35bb1] rounded-t-sm transition-all"
                      />
                    )}
                    <div
                      style={{ height: `${soldHeight}%` }}
                      className={`w-full bg-[#6c5ce7] ${returnHeight > 0 ? 'rounded-b-sm' : 'rounded-sm'} transition-all`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Dynamic X Axis Labels */}
          <div className="flex justify-between items-center text-[10px] text-gray-400 font-semibold px-2">
            {xLabels.map((item) => (
              <span key={item.date} className="truncate">{item.date}</span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
