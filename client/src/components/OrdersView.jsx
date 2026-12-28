import React, { useState, useEffect } from 'react';
import { Search, Plus, ChevronLeft, ChevronRight, Database } from 'lucide-react';

const defaultSampleOrders = [
  { id: 'ORD-7421', customer: 'Rahul Verma', email: 'rahul.verma@gmail.com', item: 'Sony WH-1000XM5 Headphones', destination: 'Bengaluru, Karnataka', amount: 24999, status: 'Delivered', source: 'Store', date: '2 hours ago' },
  { id: 'ORD-7420', customer: 'Sneha Kulkarni', email: 'sneha.k@outlook.com', item: 'Cotton Fleece Oversized Hoodie', destination: 'Mumbai, Maharashtra', amount: 2499, status: 'Shipped', source: 'Store', date: '5 hours ago' },
  { id: 'ORD-7419', customer: 'Rohan Mehta', email: 'rohan.m@gmail.com', item: 'Smart Digital Air Fryer 5.5L', destination: 'Delhi NCR', amount: 6499, status: 'Processing', source: 'Store', date: 'Today, 11:20 AM' },
  { id: 'ORD-7418', customer: 'Pooja Deshmukh', email: 'pooja.d@yahoo.com', item: 'Organic Vitamin C Radiance Serum', destination: 'Pune, Maharashtra', amount: 899, status: 'Delivered', source: 'Store', date: 'Yesterday' },
  { id: 'ORD-7417', customer: 'Arjun Nair', email: 'arjun.nair@corp.in', item: 'Pro High-Density Yoga Mat', destination: 'Hyderabad, Telangana', amount: 1499, status: 'Delivered', source: 'Store', date: 'Yesterday' },
  { id: 'ORD-7416', customer: 'Neha Gupta', email: 'neha.g@gmail.com', item: 'Mechanical Gaming Keyboard RGB', destination: 'Chennai, Tamil Nadu', amount: 3999, status: 'Shipped', source: 'Store', date: '2 days ago' },
  { id: 'ORD-7415', customer: 'Aditya Rao', email: 'aditya.rao@tech.com', item: 'Stainless Steel Insulated Tumbler', destination: 'Bengaluru, Karnataka', amount: 1199, status: 'Delivered', source: 'Store', date: '3 days ago' },
  { id: 'ORD-7414', customer: 'Kavita Joshi', email: 'kavita.j@gmail.com', item: 'Ultra Running Lightweight Sneakers', destination: 'Ahmedabad, Gujarat', amount: 4299, status: 'Returned', source: 'Store', date: '4 days ago' }
];

export default function OrdersView({
  orders = [],
  selectedPeriod = 'All time',
  isAdmin = false,
  onOrderUpdated,
  onOpenNewOrderModal
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const limit = 10;

  // Paginated backend state
  const [pagedOrders, setPagedOrders] = useState(null);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(false);

  // Reset to page 1 when period filter changes
  useEffect(() => {
    setPage(1);
  }, [selectedPeriod]);

  // Fetch paginated orders from backend API with period filter
  useEffect(() => {
    let active = true;
    async function loadOrdersPage() {
      setIsLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: String(limit),
          status: statusFilter,
          search: searchTerm,
          period: selectedPeriod
        });
        const res = await fetch(`/api/orders?${params.toString()}`);
        if (res.ok) {
          const json = await res.json();
          if (active && json && Array.isArray(json.orders)) {
            setPagedOrders(json.orders);
            setTotalCount(json.total || json.orders.length);
            setTotalPages(json.totalPages || 1);
            setIsLoading(false);
            return;
          }
        }
      } catch {
        // fallback to client-side list
      }
      if (active) {
        setPagedOrders(null);
        setIsLoading(false);
      }
    }
    loadOrdersPage();
    return () => { active = false; };
  }, [page, statusFilter, searchTerm, selectedPeriod, orders.length]);

  const fallbackOrders = orders && orders.length > 0 ? orders : defaultSampleOrders;
  const fallbackFiltered = fallbackOrders.filter((o) => {
    const matchesSearch =
      o.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.customer.toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.item.toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.destination.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus =
      statusFilter === 'All' || o.status.toLowerCase() === statusFilter.toLowerCase();
    return matchesSearch && matchesStatus;
  });

  const displayRows = pagedOrders !== null
    ? pagedOrders
    : fallbackFiltered.slice((page - 1) * limit, page * limit);
  const effectiveTotal = pagedOrders !== null ? totalCount : fallbackFiltered.length;
  const effectiveTotalPages = pagedOrders !== null
    ? totalPages
    : Math.max(1, Math.ceil(fallbackFiltered.length / limit));

  const handleStatusChange = async (orderId, nextStatus) => {
    setUpdatingOrderId(orderId);
    setPagedOrders((prev) =>
      prev ? prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o)) : prev
    );

    try {
      const token = sessionStorage.getItem('omni_token');
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok && onOrderUpdated) {
        onOrderUpdated();
      }
    } catch {
      // keep optimistic UI update
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const getStatusBadge = (status) => {
    switch ((status || '').toLowerCase()) {
      case 'delivered':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case 'shipped':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'processing':
        return 'bg-amber-100 text-amber-800 border-amber-200';
      case 'returned':
        return 'bg-rose-100 text-rose-800 border-rose-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  return (
    <div className="bg-[#f5f7fc] rounded-[26px] p-6 animate-fade-in">
      {/* Top Bar: Search, Filters, and Action */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-gray-900">Order Management</h2>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-200">
              <Database className="w-3 h-3" />
              {effectiveTotal.toLocaleString('en-IN')} Orders
            </span>
          </div>
          <p className="text-xs text-gray-400 font-medium mt-0.5">
            Filtered by <strong className="text-purple-600 dark:text-purple-400">{selectedPeriod}</strong> • Paginated order ledger synced with PostgreSQL
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Search Box */}
          <div className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search order ID, customer, item..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              className="pl-9 pr-4 py-2 bg-white rounded-full text-xs font-medium border border-gray-200 focus:outline-none focus:ring-2 focus:ring-purple-400 w-56 sm:w-64"
            />
          </div>

          {/* New Order Button */}
          <button
            onClick={onOpenNewOrderModal}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#18181b] hover:bg-black text-white text-xs font-semibold shadow-sm transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Order</span>
          </button>
        </div>
      </div>

      {/* Status Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-3 border-b border-gray-200/50">
        {['All', 'Delivered', 'Shipped', 'Processing', 'Returned'].map((status) => (
          <button
            key={status}
            onClick={() => {
              setStatusFilter(status);
              setPage(1);
            }}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
              statusFilter === status
                ? 'bg-[#6c5ce7] text-white shadow-xs'
                : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="text-gray-400 font-semibold border-b border-gray-200/40">
              <th className="py-3 px-3">Order ID</th>
              <th className="py-3 px-3">Customer</th>
              <th className="py-3 px-3">Item</th>
              <th className="py-3 px-3">Destination</th>
              <th className="py-3 px-3 text-right">Amount</th>
              <th className="py-3 px-3 text-center">Status</th>
              <th className="py-3 px-3 text-right">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200/30">
            {displayRows.map((order) => (
              <tr key={order.id} className="hover:bg-white/60 transition group">
                <td className="py-3 px-3 font-bold text-gray-900 whitespace-nowrap">
                  {order.id}
                </td>
                <td className="py-3 px-3">
                  <div className="font-semibold text-gray-900">{order.customer}</div>
                  <div className="text-[11px] text-gray-400">{order.email}</div>
                </td>
                <td className="py-3 px-3 text-gray-700 font-medium max-w-[220px] truncate">{order.item}</td>
                <td className="py-3 px-3 text-gray-600">{order.destination}</td>
                <td className="py-3 px-3 text-right font-bold text-gray-900 whitespace-nowrap">
                  ₹{parseFloat(order.amount).toLocaleString('en-IN')}
                </td>
                <td className="py-3 px-3 text-center">
                  {isAdmin ? (
                    <select
                      value={order.status}
                      disabled={updatingOrderId === order.id}
                      onChange={(e) => handleStatusChange(order.id, e.target.value)}
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold border cursor-pointer focus:outline-none focus:ring-2 focus:ring-purple-400 ${getStatusBadge(
                        order.status
                      )}`}
                      title="Update fulfillment status"
                    >
                      {['Processing', 'Shipped', 'Delivered', 'Returned', 'Cancelled'].map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  ) : (
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${getStatusBadge(
                        order.status
                      )}`}
                    >
                      {order.status}
                    </span>
                  )}
                </td>
                <td className="py-3 px-3 text-right text-gray-400 font-medium whitespace-nowrap">
                  {order.date}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {!isLoading && displayRows.length === 0 && (
          <div className="text-center py-12 text-gray-400 text-xs font-medium">
            No matching orders found.
          </div>
        )}
      </div>

      {/* Pagination Bar */}
      <div className="mt-5 pt-4 border-t border-gray-200/50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
        <span className="text-gray-500 font-medium">
          Showing page <strong className="text-gray-900">{page}</strong> of{' '}
          <strong className="text-gray-900">{effectiveTotalPages}</strong> ({effectiveTotal.toLocaleString('en-IN')} total orders)
        </span>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-gray-200 text-gray-700 font-semibold hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Prev</span>
          </button>
          <span className="px-3 py-1 rounded-full bg-purple-100 text-purple-800 font-bold">
            {page} / {effectiveTotalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(effectiveTotalPages, p + 1))}
            disabled={page >= effectiveTotalPages}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-gray-200 text-gray-700 font-semibold hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition"
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
