import React from 'react';
import { CreditCard, ShieldCheck } from 'lucide-react';

export default function TransactionsView({ orders = [] }) {
  const paymentMethods = ['UPI / Google Pay', 'PhonePe UPI', 'Razorpay PG', 'Paytm UPI', 'HDFC NetBanking', 'ICICI Credit Card'];

  const fallbackTransactions = [
    { id: 'TXN-884912', order: 'ORD-26120', method: 'UPI / Google Pay', customer: 'Rahul Verma', amount: 24999.00, fee: 49.00, status: 'Completed', date: 'Today' },
    { id: 'TXN-884911', order: 'ORD-26119', method: 'PhonePe UPI', customer: 'Sneha Kulkarni', amount: 8999.00, fee: 18.00, status: 'Processing', date: 'Today' },
    { id: 'TXN-884910', order: 'ORD-26118', method: 'Razorpay PG', customer: 'Rohan Mehta', amount: 4998.00, fee: 10.00, status: 'Completed', date: '1 day ago' },
    { id: 'TXN-884909', order: 'ORD-26117', method: 'Paytm UPI', customer: 'Pooja Deshmukh', amount: 1798.00, fee: 4.00, status: 'Completed', date: '2 days ago' },
    { id: 'TXN-884908', order: 'ORD-26116', method: 'HDFC NetBanking', customer: 'Arjun Nair', amount: 1999.00, fee: 4.00, status: 'Completed', date: '3 days ago' },
    { id: 'TXN-884907', order: 'ORD-26115', method: 'ICICI Credit Card', customer: 'Neha Gupta', amount: 6999.00, fee: 14.00, status: 'Completed', date: '4 days ago' },
  ];

  const transactions = orders.length > 0
    ? orders.slice(0, 10).map((ord, idx) => {
        const gross = Number(ord.amount) || 0;
        const fee = Math.max(1, Math.round(gross * 0.002));
        const stLower = (ord.status || '').toLowerCase();
        const txnStatus = stLower === 'returned' || stLower === 'cancelled'
          ? 'Refunded'
          : stLower === 'processing' || stLower === 'pending'
          ? 'Processing'
          : 'Completed';
        return {
          id: `TXN-${String(ord.id || '').replace(/\D/g, '').slice(-6) || 884900 + idx}`,
          order: ord.id,
          method: paymentMethods[idx % paymentMethods.length],
          customer: ord.customer,
          amount: gross,
          fee,
          status: txnStatus,
          date: ord.date || 'Recent',
        };
      })
    : fallbackTransactions;

  return (
    <div className="bg-[#f5f7fc] rounded-[26px] p-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Transaction Ledger</h2>
          <p className="text-xs text-gray-400 font-medium">
            Financial reconciliation and UPI / NetBanking payment logs
          </p>
        </div>

        <div className="flex items-center gap-2 bg-emerald-50 text-emerald-700 px-3 py-1.5 rounded-full text-xs font-semibold border border-emerald-200">
          <ShieldCheck className="w-4 h-4" />
          <span>RBI / PCI-DSS Compliant Gateway</span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="text-gray-400 font-semibold border-b border-gray-200/40">
              <th className="py-3 px-3">Transaction ID</th>
              <th className="py-3 px-3">Order Ref</th>
              <th className="py-3 px-3">Customer</th>
              <th className="py-3 px-3">Payment Method</th>
              <th className="py-3 px-3 text-right">Gross Amount</th>
              <th className="py-3 px-3 text-right">Gateway Fee</th>
              <th className="py-3 px-3 text-right">Net Payout</th>
              <th className="py-3 px-3 text-center">Status</th>
              <th className="py-3 px-3 text-right">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200/30">
            {transactions.map((txn) => {
              const net = (txn.amount - txn.fee).toFixed(2);
              return (
                <tr key={txn.id} className="hover:bg-white/60 transition">
                  <td className="py-3 px-3 font-bold text-gray-900">{txn.id}</td>
                  <td className="py-3 px-3 text-purple-600 font-semibold">{txn.order}</td>
                  <td className="py-3 px-3 text-gray-800 font-medium">{txn.customer}</td>
                  <td className="py-3 px-3 text-gray-600">
                    <span className="inline-flex items-center gap-1.5 bg-white px-2 py-0.5 rounded-md border border-gray-200 text-[11px] font-medium">
                      <CreditCard className="w-3 h-3 text-gray-500" />
                      {txn.method}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right font-bold text-gray-900">
                    ₹{txn.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="py-3 px-3 text-right text-rose-500 font-medium">
                    -₹{txn.fee.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="py-3 px-3 text-right font-extrabold text-emerald-700">
                    ₹{parseFloat(net).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="py-3 px-3 text-center">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        txn.status === 'Refunded'
                          ? 'bg-rose-100 text-rose-800'
                          : txn.status === 'Processing'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {txn.status}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right text-gray-400 font-medium">
                    {txn.date}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
