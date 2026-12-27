#!/usr/bin/env python3
"""Backtest asymmetric grid strategy over 365 days."""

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


def main():
    workspace = Path(__file__).resolve().parent
    csv_path = workspace / "data" / "csi500etf_365d.csv"
    df = pd.read_csv(csv_path)
    df["time"] = pd.to_datetime(df["time"]).dt.date

    all_results = []
    for initial_value in [1000.0, 10000.0]:
        for name, cost_offset in [("当前成本", 0.00), ("成本高5%", 0.05), ("成本高10%", 0.10)]:
            for grid_pct in [0.05, 0.10]:
                result = backtest(df, initial_value, cost_offset, grid_pct)
                result["scenario"] = name
                result["grid_pct"] = grid_pct
                all_results.append(result)

    out_path = workspace / "backtest_365d_result.json"
    out_path.write_text(json.dumps(all_results, ensure_ascii=False, indent=2, default=str), encoding="utf-8")

    # Print summary
    print(f"{'本金':>8} {'场景':>10} {'网格':>6} {'策略盈亏':>10} {'策略收益':>10} {'持有收益':>10} {'超额':>8} {'交易':>4}")
    print("-" * 85)
    for r in all_results:
        profit_str = f"+{r['profit']:.0f}" if r['profit'] >= 0 else f"{r['profit']:.0f}"
        print(f"{r['initial_value']:>8.0f} {r['scenario']:>10} {r['grid_pct']:>6.0%} {profit_str:>10} {r['total_return_pct']:>9.2f}% {r['buy_and_hold_return_pct']:>9.2f}% {r['excess_return_pct']:>7.2f}% {r['trade_count']:>4}")

    # Detailed for 1000元 当前成本 10%网格
    print("\n" + "=" * 85)
    print("1000元 · 当前成本 · 10%网格 详细记录")
    print("=" * 85)
    r = next(r for r in all_results if r["initial_value"] == 1000.0 and r["scenario"] == "当前成本" and r["grid_pct"] == 0.10)
    print(f"起始: {r['initial_shares']}股 @ {r['initial_price']:.4f} = {r['v0']:.2f}元")
    print(f"弹药: {r['ammo']:.2f}元 | 总资本: {r['total_capital']:.2f}元")
    print(f"期末: {r['final_shares']}股 + 现金{r['final_cash']:.2f}元 = {r['final_value']:.2f}元")
    print(f"盈亏: {r['profit']:.2f}元 ({r['total_return_pct']:.2f}%) | 持有收益: {r['buy_and_hold_return_pct']:.2f}%")
    print("交易记录:")
    for t in r["trades"]:
        print(f"  {t['date']} {t['action']} {t['shares_delta']}股 @ {t['price']:.4f} = {t['amount']:.2f} | {t['note']}")

    # Detailed for 10000元 当前成本 10%网格
    print("\n" + "=" * 85)
    print("10000元 · 当前成本 · 10%网格 详细记录")
    print("=" * 85)
    r = next(r for r in all_results if r["initial_value"] == 10000.0 and r["scenario"] == "当前成本" and r["grid_pct"] == 0.10)
    print(f"起始: {r['initial_shares']}股 @ {r['initial_price']:.4f} = {r['v0']:.2f}元")
    print(f"弹药: {r['ammo']:.2f}元 | 总资本: {r['total_capital']:.2f}元")
    print(f"期末: {r['final_shares']}股 + 现金{r['final_cash']:.2f}元 = {r['final_value']:.2f}元")
    print(f"盈亏: {r['profit']:.2f}元 ({r['total_return_pct']:.2f}%) | 持有收益: {r['buy_and_hold_return_pct']:.2f}%")
    print("交易记录:")
    for t in r["trades"]:
        print(f"  {t['date']} {t['action']} {t['shares_delta']}股 @ {t['price']:.4f} = {t['amount']:.2f} | {t['note']}")


if __name__ == "__main__":
    main()
