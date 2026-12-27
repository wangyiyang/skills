#!/usr/bin/env python3
"""Backtest asymmetric grid strategy on CSI 500 ETF (510500.SH)."""

import json
from dataclasses import dataclass, field
from pathlib import Path

import pandas as pd


@dataclass
class GridConfig:
    initial_shares: int = 100
    grid_pct: float = 0.10
    ammo_multiplier: float = 3.0
    stop_loss_pct: float = 0.15
    buy_grids: tuple = (2.0, 1.0)
    sell_grids: tuple = (0.30, 0.20, 0.10)
    pure_up_sell_half: bool = True
    trailing_stop_pct: float = 0.10
    cost_line: float | None = None


@dataclass
class State:
    shares: int = 0
    cash: float = 0.0
    anchor: float = 0.0
    buy_count: int = 0
    sell_count: int = 0
    trailing_high: float = 0.0
    in_trailing: bool = False
    history: list = field(default_factory=list)


def round_lot(shares: float) -> int:
    return int(shares // 100) * 100


def backtest(df: pd.DataFrame, config: GridConfig) -> dict:
    df = df.reset_index(drop=True)
    first_close = float(df.loc[0, "close"])

    cost_line = config.cost_line or first_close
    v0 = config.initial_shares * first_close
    ammo = v0 * config.ammo_multiplier

    # Correct accounting:
    # - User already holds initial_shares with cost basis = cost_line
    # - User has ammo cash available for grid trading
    # - Total capital = initial position cost + ammo
    initial_cost = config.initial_shares * cost_line
    total_capital = initial_cost + ammo

    state = State(
        shares=config.initial_shares,
        cash=ammo,
        anchor=first_close,
    )

    def record(day, action, shares_delta, price, amount, note=""):
        state.history.append({
            "date": str(day),
            "action": action,
            "shares_delta": shares_delta,
            "price": round(price, 4),
            "amount": round(amount, 2),
            "shares_after": state.shares,
            "cash_after": round(state.cash, 2),
            "anchor_after": round(state.anchor, 4),
            "note": note,
        })

    for i in range(1, len(df)):
        day = df.loc[i, "time"]
        close = float(df.loc[i, "close"])

        # --- Trailing stop mode ---
        if state.in_trailing:
            if state.shares == 0:
                continue
            state.trailing_high = max(state.trailing_high, close)
            if close <= state.trailing_high * (1 - config.trailing_stop_pct):
                amount = state.shares * close
                state.cash += amount
                record(day, "SELL_ALL", -state.shares, close, amount,
                       f"trailing stop: high={state.trailing_high:.4f}")
                state.shares = 0
                state.in_trailing = False
                state.anchor = close
                continue
            if close <= cost_line:
                amount = state.shares * close
                state.cash += amount
                record(day, "SELL_ALL", -state.shares, close, amount,
                       "breakeven floor hit")
                state.shares = 0
                state.in_trailing = False
                state.anchor = close
                continue
            continue

        # --- Enter trailing stop if above cost line ---
        if close >= cost_line:
            state.in_trailing = True
            state.trailing_high = close
            continue

        # --- Buy trigger ---
        buy_trigger = state.anchor * (1 - config.grid_pct)
        if close <= buy_trigger and state.buy_count < len(config.buy_grids):
            grid_ratio = config.buy_grids[state.buy_count]
            planned_amount = v0 * grid_ratio
            theoretical_shares = planned_amount / close
            actual_shares = round_lot(theoretical_shares)
            actual_amount = actual_shares * close

            # Risk checks
            current_value = state.shares * close + state.cash
            current_loss = (total_capital - current_value) / total_capital
            ammo_ok = state.cash >= actual_amount
            loss_ok = current_loss < config.stop_loss_pct

            if actual_shares > 0 and ammo_ok and loss_ok:
                state.shares += actual_shares
                state.cash -= actual_amount
                state.buy_count += 1
                state.anchor = close
                record(day, "BUY", actual_shares, close, actual_amount,
                       f"buy_grid_{state.buy_count}")
                continue

        # --- Sell trigger ---
        sell_trigger = state.anchor * (1 + config.grid_pct)
        if close >= sell_trigger and state.sell_count < len(config.sell_grids):
            grid_ratio = config.sell_grids[state.sell_count]
            if config.pure_up_sell_half and state.buy_count == 0 and state.sell_count == 0:
                grid_ratio /= 2.0
            theoretical_shares = state.shares * grid_ratio
            actual_shares = round_lot(theoretical_shares)
            actual_amount = actual_shares * close

            if actual_shares > 0:
                state.shares -= actual_shares
                state.cash += actual_amount
                state.sell_count += 1
                state.anchor = close
                record(day, "SELL", -actual_shares, close, actual_amount,
                       f"sell_grid_{state.sell_count}")
                continue

    # Final mark-to-market
    last_close = float(df.iloc[-1]["close"])
    final_value = state.shares * last_close + state.cash
    profit = final_value - total_capital
    total_return = profit / total_capital

    # Buy-and-hold benchmark: initial position only, no ammo deployed
    bh_final = config.initial_shares * last_close
    bh_profit = bh_final - initial_cost
    bh_return = bh_profit / initial_cost

    return {
        "initial_shares": config.initial_shares,
        "initial_price": round(first_close, 4),
        "final_price": round(last_close, 4),
        "v0": round(v0, 2),
        "ammo": round(ammo, 2),
        "cost_line": round(cost_line, 4),
        "total_capital": round(total_capital, 2),
        "final_shares": state.shares,
        "final_cash": round(state.cash, 2),
        "final_value": round(final_value, 2),
        "profit": round(profit, 2),
        "total_return_pct": round(total_return * 100, 2),
        "buy_and_hold_return_pct": round(bh_return * 100, 2),
        "excess_return_pct": round((total_return - bh_return) * 100, 2),
        "trades": state.history,
        "trade_count": len(state.history),
        "buy_count": state.buy_count,
        "sell_count": state.sell_count,
    }


def main():
    workspace = Path(__file__).resolve().parent
    csv_path = workspace / "data" / "csi500etf_180d.csv"
    df = pd.read_csv(csv_path)
    df["time"] = pd.to_datetime(df["time"]).dt.date

    results = []
    start_indices = [0, 20, 40, 60]
    for start_idx in start_indices:
        sub_df = df.iloc[start_idx:].reset_index(drop=True)
        if len(sub_df) < 20:
            continue
        for grid_pct in [0.03, 0.05, 0.10]:
            first_close = float(sub_df.loc[0, "close"])
            config = GridConfig(
                initial_shares=100,
                grid_pct=grid_pct,
                ammo_multiplier=3.0,
                stop_loss_pct=0.15,
                buy_grids=(2.0, 1.0),
                sell_grids=(0.30, 0.20, 0.10),
                pure_up_sell_half=True,
                trailing_stop_pct=0.10,
                cost_line=first_close * 1.05,
            )
            result = backtest(sub_df, config)
            result["start_idx"] = start_idx
            result["start_date"] = str(sub_df.loc[0, "time"])
            result["end_date"] = str(sub_df.iloc[-1]["time"])
            result["days"] = len(sub_df)
            result["grid_pct"] = grid_pct
            results.append(result)

    out_path = workspace / "backtest_result.json"
    out_path.write_text(json.dumps(results, ensure_ascii=False, indent=2, default=str), encoding="utf-8")

    # Print summary table
    print(f"{'起始日':>12} {'网格':>6} {'策略收益':>10} {'持有收益':>10} {'超额':>8} {'交易':>4} {'买':>3} {'卖':>3}")
    print("-" * 75)
    for r in results:
        print(f"{r['start_date']:>12} {r['grid_pct']:>6.0%} {r['total_return_pct']:>9.2f}% {r['buy_and_hold_return_pct']:>9.2f}% {r['excess_return_pct']:>7.2f}% {r['trade_count']:>4} {r['buy_count']:>3} {r['sell_count']:>3}")

    # Best result details
    best = max(results, key=lambda r: r["total_return_pct"])
    print(f"\n最佳参数: 起始 {best['start_date']}, 网格 {best['grid_pct']:.0%}")
    print(f"策略收益: {best['total_return_pct']:.2f}% | 持有收益: {best['buy_and_hold_return_pct']:.2f}% | 超额: {best['excess_return_pct']:.2f}%")
    print(f"初始: {best['initial_shares']}股 @ {best['initial_price']:.4f} | 期末: {best['final_shares']}股 + 现金{best['final_cash']:.2f}")
    print(f"总资本: {best['total_capital']:.2f} | 利润: {best['profit']:.2f} | V₀: {best['v0']:.2f} | 弹药: {best['ammo']:.2f} | 成本线: {best['cost_line']:.4f}")
    print("\n交易记录:")
    for t in best["trades"]:
        print(f"  {t['date']} {t['action']} {t['shares_delta']}股 @ {t['price']:.4f} = {t['amount']:.2f} | {t['note']}")

    # Worst result details
    worst = min(results, key=lambda r: r["total_return_pct"])
    print(f"\n最差参数: 起始 {worst['start_date']}, 网格 {worst['grid_pct']:.0%}")
    print(f"策略收益: {worst['total_return_pct']:.2f}% | 持有收益: {worst['buy_and_hold_return_pct']:.2f}% | 超额: {worst['excess_return_pct']:.2f}%")
    print("\n交易记录:")
    for t in worst["trades"]:
        print(f"  {t['date']} {t['action']} {t['shares_delta']}股 @ {t['price']:.4f} = {t['amount']:.2f} | {t['note']}")


if __name__ == "__main__":
    main()
