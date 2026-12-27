#!/usr/bin/env python3
"""Comprehensive 3-year backtest of asymmetric grid strategy."""

import json
from pathlib import Path

import pandas as pd


def round_lot(shares: float) -> int:
    return int(shares // 100) * 100


def backtest(df: pd.DataFrame, initial_value: float, cost_offset_pct: float, grid_pct: float):
    df = df.reset_index(drop=True)
    first_close = float(df.loc[0, "close"])
    cost_line = first_close * (1 + cost_offset_pct)

    initial_shares = round_lot(initial_value / first_close)
    if initial_shares == 0:
        initial_shares = 100
    v0 = initial_shares * first_close
    ammo = v0 * 3.0
    initial_cost = initial_shares * cost_line
    total_capital = initial_cost + ammo

    shares = initial_shares
    cash = ammo
    anchor = first_close
    buy_count = 0
    sell_count = 0
    trailing_high = 0.0
    in_trailing = False
    trades = []

    def record(day, action, shares_delta, price, amount, note=""):
        trades.append({
            "date": str(day),
            "action": action,
            "shares_delta": shares_delta,
            "price": round(price, 4),
            "amount": round(amount, 2),
            "shares_after": shares,
            "cash_after": round(cash, 2),
            "note": note,
        })

    for i in range(1, len(df)):
        day = df.loc[i, "time"]
        close = float(df.loc[i, "close"])

        if in_trailing:
            if shares == 0:
                continue
            trailing_high = max(trailing_high, close)
            if close <= trailing_high * 0.90:
                amount = shares * close
                cash += amount
                record(day, "SELL_ALL", -shares, close, amount, f"trailing stop high={trailing_high:.4f}")
                shares = 0
                in_trailing = False
                anchor = close
                continue
            if close <= cost_line:
                amount = shares * close
                cash += amount
                record(day, "SELL_ALL", -shares, close, amount, "breakeven floor")
                shares = 0
                in_trailing = False
                anchor = close
                continue
            continue

        if close >= cost_line:
            in_trailing = True
            trailing_high = close
            continue

        buy_trigger = anchor * (1 - grid_pct)
        if close <= buy_trigger and buy_count < 2:
            grid_ratio = [2.0, 1.0][buy_count]
            planned_amount = v0 * grid_ratio
            theoretical_shares = planned_amount / close
            actual_shares = round_lot(theoretical_shares)
            actual_amount = actual_shares * close

            current_value = shares * close + cash
            current_loss = (total_capital - current_value) / total_capital
            ammo_ok = cash >= actual_amount
            loss_ok = current_loss < 0.15

            if actual_shares > 0 and ammo_ok and loss_ok:
                shares += actual_shares
                cash -= actual_amount
                buy_count += 1
                anchor = close
                record(day, "BUY", actual_shares, close, actual_amount, f"buy_grid_{buy_count}")
                continue

        sell_trigger = anchor * (1 + grid_pct)
        if close >= sell_trigger and sell_count < 3:
            grid_ratio = [0.30, 0.20, 0.10][sell_count]
            if buy_count == 0 and sell_count == 0:
                grid_ratio /= 2.0
            theoretical_shares = shares * grid_ratio
            actual_shares = round_lot(theoretical_shares)
            actual_amount = actual_shares * close

            if actual_shares > 0:
                shares -= actual_shares
                cash += actual_amount
                sell_count += 1
                anchor = close
                record(day, "SELL", -actual_shares, close, actual_amount, f"sell_grid_{sell_count}")
                continue

    last_close = float(df.iloc[-1]["close"])
    final_value = shares * last_close + cash
    profit = final_value - total_capital
    total_return = profit / total_capital

    bh_final = initial_shares * last_close
    bh_profit = bh_final - initial_cost
    bh_return = bh_profit / initial_cost

    return {
        "initial_value": initial_value,
        "initial_shares": initial_shares,
        "initial_price": round(first_close, 4),
        "final_price": round(last_close, 4),
        "cost_line": round(cost_line, 4),
        "v0": round(v0, 2),
        "ammo": round(ammo, 2),
        "total_capital": round(total_capital, 2),
        "final_shares": shares,
        "final_cash": round(cash, 2),
        "final_value": round(final_value, 2),
        "profit": round(profit, 2),
        "total_return_pct": round(total_return * 100, 2),
        "buy_and_hold_return_pct": round(bh_return * 100, 2),
        "excess_return_pct": round((total_return - bh_return) * 100, 2),
        "trades": trades,
        "trade_count": len(trades),
        "buy_count": buy_count,
        "sell_count": sell_count,
    }


def analyze_period(df: pd.DataFrame, start_date: str, end_date: str, label: str):
    df = df.copy()
    df["time_str"] = df["time"].astype(str)
    sub = df[(df["time_str"] >= start_date) & (df["time_str"] <= end_date)].reset_index(drop=True)
    if len(sub) < 10:
        return []
    first_close = float(sub.loc[0, "close"])
    last_close = float(sub.iloc[-1]["close"])
    bh_return = (last_close - first_close) / first_close

    results = []
    for grid_pct in [0.02, 0.03, 0.05, 0.10]:
        result = backtest(sub, 10000.0, 0.05, grid_pct)
        result["period"] = label
        result["start_date"] = start_date
        result["end_date"] = end_date
        result["period_days"] = len(sub)
        result["period_bh_return"] = round(bh_return * 100, 2)
        result["grid_pct"] = grid_pct
        results.append(result)
    return results


def main():
    workspace = Path(__file__).resolve().parent
    csv_path = workspace / "data" / "csi500etf_3y.csv"
    df = pd.read_csv(csv_path)
    df["time"] = pd.to_datetime(df["time"]).dt.date

    all_results = []

    # Full 3-year backtest
    for grid_pct in [0.02, 0.03, 0.05, 0.10]:
        result = backtest(df, 10000.0, 0.05, grid_pct)
        result["period"] = "full_3y"
        result["start_date"] = str(df.loc[0, "time"])
        result["end_date"] = str(df.iloc[-1]["time"])
        result["period_days"] = len(df)
        result["period_bh_return"] = round((float(df.iloc[-1]["close"]) - float(df.loc[0, "close"])) / float(df.loc[0, "close"]) * 100, 2)
        result["grid_pct"] = grid_pct
        all_results.append(result)

    # Period-specific backtests
    periods = [
        ("2023-07-24", "2024-09-23", "bear_sideways"),
        ("2024-09-24", "2024-10-08", "big_rally"),
        ("2024-10-09", "2025-06-30", "volatile_sideways"),
        ("2025-07-01", "2026-07-23", "bull_market"),
    ]
    for start, end, label in periods:
        all_results.extend(analyze_period(df, start, end, label))

    out_path = workspace / "backtest_3y_result.json"
    out_path.write_text(json.dumps(all_results, ensure_ascii=False, indent=2, default=str), encoding="utf-8")

    # Print summary by period
    period_names = {
        "full_3y": "3年全周期",
        "bear_sideways": "2023-07~2024-09 熊市震荡",
        "big_rally": "2024-09~2024-10 政策大反弹",
        "volatile_sideways": "2024-10~2025-06 高位震荡",
        "bull_market": "2025-07~2026-07 单边牛市",
    }

    for period_key in ["full_3y", "bear_sideways", "big_rally", "volatile_sideways", "bull_market"]:
        subset = [r for r in all_results if r["period"] == period_key]
        if not subset:
            continue
        print(f"\n{'='*80}")
        print(f"{period_names.get(period_key, period_key)}")
        print(f"{'='*80}")
        print(f"{'网格':>6} {'策略盈亏':>10} {'策略收益':>10} {'持有收益':>10} {'超额':>8} {'交易':>4} {'买':>3} {'卖':>3}")
        print("-" * 65)
        for r in sorted(subset, key=lambda x: x["grid_pct"]):
            profit_str = f"+{r['profit']:.0f}" if r['profit'] >= 0 else f"{r['profit']:.0f}"
            print(f"{r['grid_pct']:>6.0%} {profit_str:>10} {r['total_return_pct']:>9.2f}% {r['buy_and_hold_return_pct']:>9.2f}% {r['excess_return_pct']:>7.2f}% {r['trade_count']:>4} {r['buy_count']:>3} {r['sell_count']:>3}")

    # Best overall
    best = max(all_results, key=lambda r: r["total_return_pct"])
    print(f"\n{'='*80}")
    print("最佳组合")
    print(f"{'='*80}")
    print(f"期间: {period_names.get(best['period'], best['period'])} | 网格: {best['grid_pct']:.0%}")
    print(f"策略: {best['total_return_pct']:.2f}% | 持有: {best['buy_and_hold_return_pct']:.2f}% | 超额: {best['excess_return_pct']:.2f}%")
    print(f"盈亏: {best['profit']:.2f}元 | 交易: {best['trade_count']}次 (买{best['buy_count']} 卖{best['sell_count']})")

    # Grid spacing comparison for full 3y
    print(f"\n{'='*80}")
    print("3年全周期 · 网格间距对比")
    print(f"{'='*80}")
    full_3y = [r for r in all_results if r["period"] == "full_3y"]
    for r in sorted(full_3y, key=lambda x: x["grid_pct"]):
        print(f"网格 {r['grid_pct']:.0%}: 策略 {r['total_return_pct']:>6.2f}% | 持有 {r['buy_and_hold_return_pct']:>6.2f}% | 交易 {r['trade_count']}次")


if __name__ == "__main__":
    main()
