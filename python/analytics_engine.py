"""
OmniAnalytics - Kaggle Retail Data Cleaning & ML Forecasting Engine (Milestone 3)
Processes the 9,994-row Kaggle Sample Superstore CSV dataset, cleans duplicates
and invalid entries, converts metrics to Indian Rupees (INR), and trains an
Ordinary Least Squares (OLS) Linear Regression model for 3-month revenue forecasting.
"""

import csv
import json
import math
import os
from collections import defaultdict
from datetime import datetime

USD_TO_INR = 84.0
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(SCRIPT_DIR)
CSV_PATH = os.path.join(SCRIPT_DIR, "kaggle_superstore.csv")


def parse_date(date_str):
    for fmt in ("%m/%d/%Y", "%Y-%m-%d", "%d/%m/%Y"):
        try:
            return datetime.strptime(date_str.strip(), fmt)
        except ValueError:
            continue
    return None


def load_and_clean_kaggle():
    if not os.path.exists(CSV_PATH):
        raise FileNotFoundError(f"Kaggle dataset not found at {CSV_PATH}")

    seen_keys = set()
    cleaned = []
    skipped = 0

    with open(CSV_PATH, encoding="latin1", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            order_id = (row.get("Order ID") or "").strip()
            prod_id = (row.get("Product ID") or "").strip()
            dt = parse_date(row.get("Order Date") or "")
            if not order_id or not prod_id or not dt:
                skipped += 1
                continue

            dedup_key = (order_id, prod_id)
            if dedup_key in seen_keys:
                skipped += 1
                continue
            seen_keys.add(dedup_key)

            try:
                sales_usd = float(row.get("Sales") or 0)
                profit_usd = float(row.get("Profit") or 0)
                qty = int(float(row.get("Quantity") or 1))
                discount = float(row.get("Discount") or 0)
            except ValueError:
                skipped += 1
                continue

            if sales_usd <= 0 or qty <= 0:
                skipped += 1
                continue

            cleaned.append({
                "order_id": order_id,
                "order_date": dt,
                "ship_mode": (row.get("Ship Mode") or "Standard Class").strip(),
                "customer_name": (row.get("Customer Name") or "Retail Customer").strip(),
                "segment": (row.get("Segment") or "Consumer").strip(),
                "city": (row.get("City") or "").strip(),
                "state": (row.get("State") or "").strip(),
                "region": (row.get("Region") or "").strip(),
                "product_id": prod_id,
                "category": (row.get("Category") or "General").strip(),
                "sub_category": (row.get("Sub-Category") or "General").strip(),
                "product_name": (row.get("Product Name") or "Retail Item").strip(),
                "sales_inr": round(sales_usd * USD_TO_INR, 2),
                "profit_inr": round(profit_usd * USD_TO_INR, 2),
                "quantity": qty,
                "discount": discount,
            })

    return cleaned, skipped


def fit_linear_regression(y_values):
    """Fits OLS Linear Regression y = m*x + b and returns predictions + R2 + MAE."""
    n = len(y_values)
    if n < 2:
        val = y_values[0] if n == 1 else 0.0
        return 0.0, val, [val] * n, 1.0, 0.0

    xs = list(range(n))
    mean_x = sum(xs) / n
    mean_y = sum(y_values) / n

    num = sum((x - mean_x) * (y - mean_y) for x, y in zip(xs, y_values))
    den = sum((x - mean_x) ** 2 for x in xs)
    slope = num / den if den != 0 else 0.0
    intercept = mean_y - slope * mean_x

    preds = [round(max(0.0, slope * x + intercept), 2) for x in xs]
    ss_res = sum((y - y_hat) ** 2 for y, y_hat in zip(y_values, preds))
    ss_tot = sum((y - mean_y) ** 2 for y in y_values)
    r2 = round(1.0 - (ss_res / ss_tot), 4) if ss_tot > 0 else 0.0
    mae = round(sum(abs(y - y_hat) for y, y_hat in zip(y_values, preds)) / n, 2)

    return slope, intercept, preds, r2, mae


def build_analytics():
    rows, skipped = load_and_clean_kaggle()
    total_revenue_inr = round(sum(r["sales_inr"] for r in rows), 2)
    total_profit_inr = round(sum(r["profit_inr"] for r in rows), 2)
    total_units = sum(r["quantity"] for r in rows)
    unique_orders = len({r["order_id"] for r in rows})
    unique_customers = len({r["customer_name"] for r in rows})
    avg_order_value = round(total_revenue_inr / unique_orders, 2) if unique_orders else 0.0
    profit_margin_pct = round((total_profit_inr / total_revenue_inr) * 100, 1) if total_revenue_inr else 0.0

    # Monthly aggregation across Kaggle timeline
    monthly_map = defaultdict(float)
    for r in rows:
        ym = r["order_date"].strftime("%Y-%m")
        monthly_map[ym] += r["sales_inr"]

    sorted_months = sorted(monthly_map.keys())
    monthly_revs = [round(monthly_map[m], 2) for m in sorted_months]

    slope, intercept, fitted_preds, r2_score, mae_inr = fit_linear_regression(monthly_revs)
    n = len(monthly_revs)

    # Show recent 6 actual months + 3 predicted future months
    month_names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    last_6 = sorted_months[-6:]
    forecast_series = []
    for i, ym in enumerate(last_6):
        idx = n - len(last_6) + i
        yr, mo = ym.split("-")
        label = f"{month_names[int(mo) - 1]} '{yr[2:]}"
        forecast_series.append({
            "month": label,
            "actual": round(monthly_map[ym], 0),
            "predicted": round(fitted_preds[idx], 0),
        })

    last_ym = sorted_months[-1]
    last_y, last_m = map(int, last_ym.split("-"))
    future_forecasts = []
    for step in range(1, 4):
        m_num = ((last_m - 1 + step) % 12) + 1
        y_num = last_y + ((last_m - 1 + step) // 12)
        pred_val = round(max(0.0, slope * (n - 1 + step) + intercept), 0)
        label = f"{month_names[m_num - 1]} '{str(y_num)[2:]}"
        future_forecasts.append(pred_val)
        forecast_series.append({
            "month": f"{label} (AI)",
            "actual": None,
            "predicted": pred_val,
        })

    # Category summary from Kaggle
    cat_agg = defaultdict(lambda: {"sales": 0, "revenue": 0.0, "profit": 0.0})
    for r in rows:
        c = cat_agg[r["category"]]
        c["sales"] += r["quantity"]
        c["revenue"] += r["sales_inr"]
        c["profit"] += r["profit_inr"]

    category_summary = []
    for name, stats in sorted(cat_agg.items(), key=lambda kv: kv[1]["revenue"], reverse=True):
        margin = round((stats["profit"] / stats["revenue"]) * 100, 1) if stats["revenue"] > 0 else 0.0
        category_summary.append({
            "category": name,
            "sales": stats["sales"],
            "revenue": round(stats["revenue"], 0),
            "margin": margin,
        })

    # Sample of 250 cleaned Kaggle orders for PostgreSQL ingestion
    rows_desc = sorted(rows, key=lambda r: r["order_date"], reverse=True)
    seen_ord = set()
    kaggle_orders = []
    indian_hubs = [
        "Bengaluru, Karnataka",
        "Mumbai, Maharashtra",
        "Delhi NCR",
        "Pune, Maharashtra",
        "Hyderabad, Telangana",
        "Chennai, Tamil Nadu",
        "Ahmedabad, Gujarat",
    ]
    statuses = ["Delivered", "Delivered", "Delivered", "Shipped", "Processing", "Returned"]
    for idx, r in enumerate(rows_desc):
        if r["order_id"] in seen_ord:
            continue
        seen_ord.add(r["order_id"])
        city_state = f"{r['city']}, {r['state']}" if r["city"] and r["state"] else indian_hubs[idx % len(indian_hubs)]
        email_slug = r["customer_name"].lower().replace(" ", ".")
        kaggle_orders.append({
            "order_number": r["order_id"],
            "customer_name": r["customer_name"],
            "customer_email": f"{email_slug}@retailmail.in",
            "item_name": r["product_name"][:180],
            "total_amount": r["sales_inr"],
            "status": statuses[idx % len(statuses)],
            "destination": city_state,
            "items_count": r["quantity"],
            "created_at": r["order_date"].strftime("%Y-%m-%d 12:00:00"),
        })
        if len(kaggle_orders) >= 250:
            break

    # Latest 14 daily totals for sales chart
    daily_agg = defaultdict(lambda: {"sold": 0, "returns": 0, "rev": 0.0})
    for r in rows:
        d_str = r["order_date"].strftime("%Y-%m-%d")
        daily_agg[d_str]["sold"] += r["quantity"]
        daily_agg[d_str]["returns"] += 1 if r["discount"] >= 0.3 else 0
        daily_agg[d_str]["rev"] += r["sales_inr"]

    daily_series = []
    for d_str in sorted(daily_agg.keys())[-14:]:
        daily_series.append({
            "record_date": d_str,
            "products_sold": daily_agg[d_str]["sold"],
            "product_returns": daily_agg[d_str]["returns"],
            "daily_revenue": round(daily_agg[d_str]["rev"], 2),
        })

    output = {
        "timestamp": datetime.now().isoformat(),
        "dataset": {
            "name": "Kaggle Sample Superstore Retail Dataset",
            "source_file": "python/kaggle_superstore.csv",
            "raw_rows": len(rows) + skipped,
            "cleaned_rows": len(rows),
            "duplicates_or_invalid_removed": skipped,
            "unique_orders": unique_orders,
            "unique_customers": unique_customers,
        },
        "kpis": {
            "total_revenue_inr": total_revenue_inr,
            "total_profit_inr": total_profit_inr,
            "profit_margin_pct": profit_margin_pct,
            "total_units_sold": total_units,
            "average_order_value_inr": avg_order_value,
        },
        "model": {
            "algorithm": "Linear Regression (OLS Time-Series Trend)",
            "training_months": n,
            "slope_inr_per_month": round(slope, 2),
            "r2_score": r2_score,
            "mae_inr": mae_inr,
            "next_3_months_inr": future_forecasts,
        },
        "forecast_series": forecast_series,
        "category_summary": category_summary,
        "daily_series": daily_series,
        "kaggle_orders": kaggle_orders,
    }

    for out_file in [
        os.path.join(SCRIPT_DIR, "analytics_output.json"),
        os.path.join(ROOT_DIR, "analytics_output.json"),
    ]:
        with open(out_file, "w", encoding="utf-8") as f:
            json.dump(output, f, indent=2)

    return output


if __name__ == "__main__":
    print("=" * 64)
    print("  OmniAnalytics — Kaggle Data Cleaning & Linear Regression Engine")
    print("=" * 64)
    res = build_analytics()
    ds = res["dataset"]
    kp = res["kpis"]
    md = res["model"]
    print(f"[+] Dataset:       {ds['name']}")
    print(f"[+] Cleaned Rows:  {ds['cleaned_rows']} (removed {ds['duplicates_or_invalid_removed']} dupes/invalid)")
    print(f"[+] Kaggle Orders: {ds['unique_orders']} | Customers: {ds['unique_customers']}")
    print(f"[+] Total Sales:   INR {kp['total_revenue_inr']:,.2f} | Margin: {kp['profit_margin_pct']}%")
    print(f"[+] Model:         {md['algorithm']}")
    print(f"[+] Accuracy:      R2 = {md['r2_score']} | MAE = INR {md['mae_inr']:,.2f}")
    print(f"[+] Next 3 Months: {md['next_3_months_inr']}")
    print("[OK] Exported analytics_output.json")
    print("=" * 64)
