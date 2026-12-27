# 网格交易策略示例

你好！由于你的需求描述比较简略，我先给出一个**最小可用、可扩展的网格交易策略模板**（Python）。如果你有特定标的、交易所接口或语言要求，可以告诉我，我再进一步调整。

## 策略思路

1. 在当前价格附近，按固定间距生成若干网格档位（上方卖、下方买）。
2. 在每个档位挂限价单：低于现价挂买单，高于现价挂卖单。
3. 当某个买单成交后，在其上一档挂卖单；当某个卖单成交后，在其下一档挂买单。
4. 定期轮询订单状态并平衡网格。

## 示例代码

```python
"""
极简网格交易策略（Python 模板）
仅作示例，未接入真实交易所，实盘前请完善风险控制和异常处理。
"""
from dataclasses import dataclass
from typing import Dict, List, Optional


@dataclass
class GridConfig:
    symbol: str            # 交易对，例如 "BTC/USDT"
    lower_price: float     # 网格下边界
    upper_price: float     # 网格上边界
    grid_count: int        # 网格数量
    invest_amount: float   # 每格投入金额（或数量）
    max_position: float    # 最大持仓限制


class GridStrategy:
    def __init__(self, config: GridConfig):
        self.cfg = config
        self.grids = self._build_grids()
        self.orders: Dict[float, dict] = {}  # 档位 -> 订单
        self.position = 0.0
        self.cash = 0.0

    def _build_grids(self) -> List[float]:
        step = (self.cfg.upper_price - self.cfg.lower_price) / self.cfg.grid_count
        return [self.cfg.lower_price + i * step for i in range(self.cfg.grid_count + 1)]

    def get_current_price(self) -> float:
        # TODO: 接入交易所行情接口
        raise NotImplementedError("请接入 get_current_price，例如 ccxt 或交易所 API")

    def place_order(self, side: str, price: float, amount: float) -> str:
        # TODO: 接入交易所下单接口
        raise NotImplementedError("请接入 place_order，返回订单 ID")

    def cancel_order(self, order_id: str) -> None:
        # TODO: 接入交易所撤单接口
        raise NotImplementedError("请接入 cancel_order")

    def get_filled_orders(self) -> List[dict]:
        # TODO: 查询已成交订单
        return []

    def initialize_grid(self) -> None:
        """根据当前价格初始化挂单。"""
        current_price = self.get_current_price()
        for price in self.grids:
            if price < current_price:
                side = "buy"
            elif price > current_price:
                side = "sell"
            else:
                continue
            amount = self.cfg.invest_amount / price
            order_id = self.place_order(side, price, amount)
            self.orders[price] = {"id": order_id, "side": side, "amount": amount}

    def rebalance(self) -> None:
        """成交后，在反方向补挂新单。"""
        filled = self.get_filled_orders()
        for order in filled:
            price = order["price"]
            side = order["side"]
            amount = order["amount"]

            # 更新仓位
            if side == "buy":
                self.position += amount
                self.cash -= price * amount
                new_side = "sell"
                new_price = self._next_grid_up(price)
            else:
                self.position -= amount
                self.cash += price * amount
                new_side = "buy"
                new_price = self._next_grid_down(price)

            # 撤掉旧单记录
            self.orders.pop(price, None)

            # 风控：不超出最大持仓
            if new_side == "buy" and self.position >= self.cfg.max_position:
                continue
            if new_side == "sell" and self.position <= 0:
                continue

            if new_price is not None:
                order_id = self.place_order(new_side, new_price, amount)
                self.orders[new_price] = {"id": order_id, "side": new_side, "amount": amount}

    def _next_grid_up(self, price: float) -> Optional[float]:
        for g in self.grids:
            if g > price:
                return g
        return None

    def _next_grid_down(self, price: float) -> Optional[float]:
        for g in reversed(self.grids):
            if g < price:
                return g
        return None

    def run_once(self) -> None:
        if not self.orders:
            self.initialize_grid()
        else:
            self.rebalance()


if __name__ == "__main__":
    config = GridConfig(
        symbol="BTC/USDT",
        lower_price=60000.0,
        upper_price=70000.0,
        grid_count=10,
        invest_amount=100.0,
        max_position=0.1,
    )
    strategy = GridStrategy(config)
    # strategy.run_once()  # 接入真实 API 后调用
```

## 使用说明

1. **接入交易所**：将 `get_current_price`、`place_order`、`cancel_order`、`get_filled_orders` 替换为真实 API（如 CCXT、Binance API、OKX API）。
2. **风控**：建议加入止损、最大持仓、最大回撤、异常重试等机制。
3. **运行方式**：可用定时任务（如 `while True + sleep`）或事件驱动（WebSocket 推送成交）。
4. **参数调优**：网格间距、资金分配需根据标的波动率调整。

## 需要进一步确认的问题

- 你希望我使用哪种编程语言？（Python / JavaScript / Go / 其他）
- 是否有目标交易所或 API？（Binance、OKX、CCXT 等）
- 交易标的和资金规模？
- 是否需要完整可运行的实盘代码，还是策略逻辑示例即可？

告诉我后，我可以给出更贴合你场景的版本。
