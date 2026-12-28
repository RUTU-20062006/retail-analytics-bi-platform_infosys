import React, { useState } from 'react';
import { MoreVertical } from 'lucide-react';

export default function MetricCards({
  kpis,
  totalRevenue,
  lastActivity = [],
  salesAnalytics = [],
  onSeeAllActivity,
  onViewOrders
}) {
  const [hoveredBar, setHoveredBar] = useState(null);

  const displayRevenue = kpis?.totalRevenue?.formatted
    ? kpis.totalRevenue.formatted
    : totalRevenue > 0
      ? `₹ ${totalRevenue.toLocaleString('en-IN')}`
      : '₹ 14,29,900';

  const displayRevenueGrowth = kpis?.totalRevenue?.growth || '+29.5%';
  const displayRevenueSub = kpis?.totalRevenue?.lastMonthFormatted || '₹ 13,85,400 last month';

  const displayCustomersCount = kpis?.totalCustomers?.formatted || '9,706';
  const displayCustomersGrowth = kpis?.totalCustomers?.growth || '+32.4%';
  const displayCustomersSub = kpis?.totalCustomers?.lastMonthFormatted || '819 customers last month';

  const displayOrdersCount = kpis?.totalOrders?.formatted || '7,412';
  const displayOrdersGrowth = kpis?.totalOrders?.growth || '+8.9%';
  const displayOrdersSub = kpis?.totalOrders?.lastMonthFormatted || '13,590 store visits this month';

  const revenueData = kpis?.totalRevenue?.chart || [
    { month: 'Mar', value: 38, amount: 589000 },
    { month: 'Apr', value: 48, amount: 744000 },
    { month: 'May', value: 42, amount: 651000 },
    { month: 'Jun', value: 65, amount: 1007500 },
    { month: 'Jul', value: 32, amount: 496000 },
    { month: 'Aug', value: 55, amount: 852500 },
    { month: 'Sep', value: 72, amount: 1116000 },
    { month: 'Oct', value: 60, amount: 930000 },
    { month: 'Nov', value: 92, amount: 1426000 },
    { month: 'Dec', value: 85, amount: 1317500 }
  ];

  // Dynamic sparkline points built from live salesAnalytics (or graceful defaults)
  const sparkSource = Array.isArray(salesAnalytics) && salesAnalytics.length >= 2
    ? salesAnalytics.slice(-5).map((d) => ({
        label: d.date,
        val: Number(d.sold) || 0,
      }))
    : [
        { label: '1 Jul', val: 120 },
        { label: '8 Jul', val: 105 },
        { label: '16 Jul', val: 98 },
        { label: '20 Jul', val: 155 },
        { label: '25 Jul', val: 172 },
      ];

  const sparkMax = Math.max(1, ...sparkSource.map((s) => s.val));
  const sparkCoords = sparkSource.map((pt, idx) => {
    const x = sparkSource.length === 1 ? 135 : Math.round((idx / (sparkSource.length - 1)) * 270);
    const y = Math.round(74 - (pt.val / sparkMax) * 56);
    return { x, y, label: pt.label };
  });

  const buildSmoothPath = (pts) => {
    if (pts.length === 0) return 'M 0 45 L 270 45';
    if (pts.length === 1) return `M 0 ${pts[0].y} L 270 ${pts[0].y}`;
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cx = Math.round((p0.x + p1.x) / 2);
      d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
    }
    return d;
  };
  const sparkLinePath = buildSmoothPath(sparkCoords);
  const sparkAreaPath = `${sparkLinePath} L ${sparkCoords[sparkCoords.length - 1].x} 90 L ${sparkCoords[0].x} 90 Z`;
  const lastSparkPt = sparkCoords[sparkCoords.length - 1];

  // Fallback Indian customer activities with initials avatars (used when DB feed is empty)
  const defaultActivities = [
    {
      id: 1,
      name: 'Rahul Verma',
      initials: 'RV',
      color: 'bg-blue-100 text-blue-700',
      item: 'Wireless Earbuds',
      time: '2 mins ago'
    },
    {
      id: 2,
      name: 'Sneha Kulkarni',
      initials: 'SK',
      color: 'bg-purple-100 text-purple-700',
      item: 'Non-Slip Yoga Mat',
      time: '14 mins ago'
    },
    {
      id: 3,
      name: 'Rohan Mehta',
      initials: 'RM',
      color: 'bg-emerald-100 text-emerald-700',
      item: 'Running Sneakers',
      time: '1 hour ago'
    }
  ];

  const badgePalette = [
    'bg-blue-100 text-blue-700',
    'bg-purple-100 text-purple-700',
    'bg-emerald-100 text-emerald-700',
  ];

  const activityItems = (Array.isArray(lastActivity) && lastActivity.length > 0
    ? lastActivity.slice(0, 3)
    : defaultActivities
  ).map((act, idx) => ({
    ...act,
    initials: act.initials || (act.name ? act.name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase() : 'CU'),
    color: act.color || badgePalette[idx % badgePalette.length],
  }));

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
      {/* 1. Total Revenue Card */}
      <div className="bg-[#f5f7fc] rounded-[26px] p-5 flex flex-col justify-between transition-all hover:shadow-sm">
        <div>
          <span className="text-sm font-medium text-gray-600">Total Revenue</span>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-[26px] font-bold text-gray-900 tracking-tight">
              {displayRevenue}
            </span>
            <span className="bg-[#18181b] text-white text-[11px] font-semibold px-2 py-0.5 rounded-full">
              {displayRevenueGrowth}
            </span>
          </div>
          <p className="text-xs text-gray-400 mt-0.5 font-medium">
            {displayRevenueSub}
          </p>
        </div>

        {/* Revenue Bars Chart */}
        <div className="mt-6 pt-2">
          <div className="h-24 flex items-end justify-between gap-1.5 px-1 relative">
            {revenueData.map((item, idx) => {
              const heightPercent = `${item.value}%`;
              const isHovered = hoveredBar === idx;
              const barAmount = item.amount !== undefined ? item.amount : item.value * 15500;
              return (
                <div
                  key={`${item.month}-${idx}`}
                  className="flex-1 flex flex-col items-center justify-end h-full group relative cursor-pointer"
                  onMouseEnter={() => setHoveredBar(idx)}
                  onMouseLeave={() => setHoveredBar(null)}
                >
                  {isHovered && (
                    <div className="absolute -top-8 bg-neutral-900 text-white text-[10px] font-medium py-1 px-2 rounded-md shadow-md pointer-events-none z-10 whitespace-nowrap">
                      {item.month}: ₹ {Number(barAmount).toLocaleString('en-IN')}
                    </div>
                  )}
                  <div className="w-full flex justify-center items-end h-full">
                    <div
                      style={{ height: heightPercent }}
                      className={`w-full max-w-[14px] bg-[#6c5ce7] rounded-t-sm transition-all duration-200 ${
                        isHovered ? 'brightness-110 scale-y-105' : 'opacity-90'
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          {/* Month labels */}
          <div className="flex justify-between items-center text-[10px] text-gray-400 mt-2 font-medium px-0.5">
            {revenueData.map((item, idx) => (
              <span key={`${item.month}-${idx}`} className="text-center flex-1 truncate">
                {item.month}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* 2. Total Customers Card */}
      <div className="bg-[#f5f7fc] rounded-[26px] p-5 flex flex-col justify-between transition-all hover:shadow-sm">
        <div>
          <span className="text-sm font-medium text-gray-600">Total Customers</span>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-[26px] font-bold text-gray-900 tracking-tight">
              {displayCustomersCount}
            </span>
            <span className="bg-[#18181b] text-white text-[11px] font-semibold px-2 py-0.5 rounded-full">
              {displayCustomersGrowth}
            </span>
          </div>
          <p className="text-xs text-gray-400 mt-0.5 font-medium">
            {displayCustomersSub}
          </p>
        </div>

        {/* Gender Demographics Split Blocks */}
        <div className="mt-6 pt-2">
          <div className="flex gap-2 h-20 items-stretch">
            {/* Men Segment (63%) */}
            <div
              className="bg-[#6c5ce7] text-white rounded-2xl flex flex-col items-center justify-center font-bold text-sm shadow-sm transition hover:brightness-105 cursor-pointer"
              style={{ width: '63%' }}
              title="6,115 Men customers (63%)"
            >
              <span>63%</span>
            </div>

            {/* Women Segment (37%) */}
            <div
              className="bg-[#f35bb1] text-white rounded-2xl flex flex-col items-center justify-center font-bold text-sm shadow-sm transition hover:brightness-105 cursor-pointer"
              style={{ width: '37%' }}
              title="3,591 Women customers (37%)"
            >
              <span>37%</span>
            </div>
          </div>

          {/* Legend */}
          <div className="flex items-center justify-center gap-5 mt-4 text-xs font-semibold text-gray-700">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#6c5ce7]" />
              <span>Men</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#f35bb1]" />
              <span>Women</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Total Orders Card */}
      <div className="bg-[#f5f7fc] rounded-[26px] p-5 flex flex-col justify-between transition-all hover:shadow-sm">
        <div>
          <span className="text-sm font-medium text-gray-600">Total Orders</span>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-[26px] font-bold text-gray-900 tracking-tight">
              {displayOrdersCount}
            </span>
            <span className="bg-[#18181b] text-white text-[11px] font-semibold px-2 py-0.5 rounded-full">
              {displayOrdersGrowth}
            </span>
          </div>
          <p className="text-xs text-gray-400 mt-0.5 font-medium">
            {displayOrdersSub}
          </p>
        </div>

        {/* Dynamic Smooth Spline Area Chart */}
        <div className="mt-6 pt-2">
          <div className="h-20 w-full relative">
            <svg
              viewBox="0 0 280 90"
              className="w-full h-full overflow-visible"
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id="orderGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6c5ce7" stopOpacity="0.38" />
                  <stop offset="100%" stopColor="#6c5ce7" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Area fill */}
              <path
                d={sparkAreaPath}
                fill="url(#orderGrad)"
              />

              {/* Stroke line */}
              <path
                d={sparkLinePath}
                fill="none"
                stroke="#6c5ce7"
                strokeWidth="2.5"
                strokeLinecap="round"
              />

              {/* Dot indicator */}
              <circle
                cx={lastSparkPt.x}
                cy={lastSparkPt.y}
                r="4.5"
                fill="#6c5ce7"
                stroke="#ffffff"
                strokeWidth="2"
              />
            </svg>
          </div>

          {/* Dynamic Dates labels */}
          <div className="flex justify-between items-center text-[10px] text-gray-400 mt-2 font-medium gap-1">
            {sparkCoords.map((pt, idx) => (
              <span key={`${pt.label}-${idx}`} className="truncate">{pt.label}</span>
            ))}
          </div>
        </div>
      </div>

      {/* 4. Last Activity Card (Live PostgreSQL Activity + Initials Avatar Badges) */}
      <div className="bg-[#f5f7fc] rounded-[26px] p-5 flex flex-col justify-between transition-all hover:shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-gray-800">Last activity</span>
          <button
            onClick={onSeeAllActivity}
            className="text-xs font-semibold text-gray-600 hover:text-black underline cursor-pointer"
          >
            See all
          </button>
        </div>

        {/* Activity Items List with Initials Circles */}
        <div className="mt-4 space-y-3.5">
          {activityItems.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-3 group">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className={`w-9 h-9 rounded-full ${item.color} flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs`}>
                  {item.initials}
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-bold text-gray-900 truncate">
                    {item.name}
                  </h4>
                  <p className="text-[11px] text-gray-500 truncate">
                    {item.action || 'Purchased'}{' '}
                    <span className="font-semibold text-gray-700 underline decoration-gray-300">{item.item}</span>
                  </p>
                </div>
              </div>

              <button
                onClick={onViewOrders || onSeeAllActivity}
                className="text-gray-400 hover:text-gray-700 p-1 rounded-full hover:bg-gray-200/60 transition cursor-pointer shrink-0"
                title="View order details"
              >
                <MoreVertical className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        {/* Bottom hint */}
        <div className="text-[10px] text-gray-400 text-right mt-2 font-medium">
          Live store transactions
        </div>
      </div>
    </div>
  );
}
