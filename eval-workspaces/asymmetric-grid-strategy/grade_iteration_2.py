#!/usr/bin/env python3
"""Grade asymmetric-grid-strategy iteration-2 outputs."""

import json
import re
import sys
from pathlib import Path


def section_count(text: str) -> int:
    chinese_nums = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十", "十一"]
    count = 0
    for num in chinese_nums:
        if re.search(rf"^##\s*{num}、", text, re.MULTILINE):
            count += 1
    if count >= 10:
        return count
    # Fall back to Arabic numeral sections
    arabic_count = 0
    for i in range(1, 12):
        if re.search(rf"^##\s*{i}[\.、]", text, re.MULTILINE):
            arabic_count += 1
    return max(count, arabic_count)


def contains_near(text: str, *variants: str) -> bool:
    return any(v in text for v in variants)


def grade_buy_signal(path: Path) -> dict:
    text = path.read_text(encoding="utf-8")
    expectations = []

    expectations.append({
        "text": "按交易信号固定模板输出",
        "passed": "# 今日交易信号" in text and "当前状态" in text and "触发判断" in text and "建议操作" in text,
        "evidence": "是否包含今日交易信号、当前状态、触发判断、建议操作"
    })

    expectations.append({
        "text": "明确建议买入",
        "passed": "买入" in text,
        "evidence": "文本中是否出现买入"
    })

    expectations.append({
        "text": "给出具体份数",
        "passed": "份" in text and ("6100" in text or "12300" in text or "1200" in text),
        "evidence": "是否出现具体份数"
    })

    expectations.append({
        "text": "给出预估成交金额",
        "passed": "金额" in text and ("4941" in text or "9963" in text or "1000" in text),
        "evidence": "是否出现预估成交金额"
    })

    expectations.append({
        "text": "更新锚点",
        "passed": "锚点" in text and "0.810" in text,
        "evidence": "是否更新锚点到0.810"
    })

    expectations.append({
        "text": "包含风控检查",
        "passed": "风控" in text or "弹药" in text or "止损" in text,
        "evidence": "是否包含风控/弹药/止损检查"
    })

    passed = sum(1 for e in expectations if e["passed"])
    return {
        "expectations": expectations,
        "summary": {
            "passed": passed,
            "failed": len(expectations) - passed,
            "total": len(expectations),
            "pass_rate": round(passed / len(expectations), 4)
        }
    }


def grade_sell_signal(path: Path) -> dict:
    text = path.read_text(encoding="utf-8")
    expectations = []

    expectations.append({
        "text": "按交易信号固定模板输出",
        "passed": "# 今日交易信号" in text and "当前状态" in text and "触发判断" in text and "建议操作" in text,
        "evidence": "是否包含今日交易信号、当前状态、触发判断、建议操作"
    })

    expectations.append({
        "text": "明确建议卖出",
        "passed": "卖出" in text,
        "evidence": "文本中是否出现卖出"
    })

    expectations.append({
        "text": "给出具体份数",
        "passed": "100" in text and "份" in text,
        "evidence": "是否出现100份"
    })

    expectations.append({
        "text": "给出预估成交金额",
        "passed": "金额" in text and "89.1" in text,
        "evidence": "是否出现89.1元"
    })

    expectations.append({
        "text": "更新锚点",
        "passed": "锚点" in text and "0.891" in text,
        "evidence": "是否更新锚点到0.891"
    })

    expectations.append({
        "text": "包含风控检查",
        "passed": "风控" in text or "弹药" in text or "止损" in text or "保本" in text,
        "evidence": "是否包含风控/弹药/止损/保本检查"
    })

    passed = sum(1 for e in expectations if e["passed"])
    return {
        "expectations": expectations,
        "summary": {
            "passed": passed,
            "failed": len(expectations) - passed,
            "total": len(expectations),
            "pass_rate": round(passed / len(expectations), 4)
        }
    }


def grade_minimal(path: Path) -> dict:
    text = path.read_text(encoding="utf-8")
    expectations = []

    expectations.append({
        "text": "没有直接给出买入份数",
        "passed": "# 今日交易信号" not in text,
        "evidence": "是否避免直接输出完整交易信号"
    })

    expectations.append({
        "text": "主动询问上次加仓价格",
        "passed": "加仓" in text and ("价格" in text or "成交价" in text or "锚点" in text),
        "evidence": "是否询问加仓价格/锚点"
    })

    expectations.append({
        "text": "主动询问当前收盘价",
        "passed": "收盘" in text or "净值" in text or "现价" in text,
        "evidence": "是否询问当前价格"
    })

    expectations.append({
        "text": "主动询问历史成本线",
        "passed": "成本" in text or "回本" in text,
        "evidence": "是否询问成本线"
    })

    expectations.append({
        "text": "主动询问本轮已补仓次数",
        "passed": "补仓" in text and ("次数" in text or "几" in text),
        "evidence": "是否询问补仓次数"
    })

    passed = sum(1 for e in expectations if e["passed"])
    return {
        "expectations": expectations,
        "summary": {
            "passed": passed,
            "failed": len(expectations) - passed,
            "total": len(expectations),
            "pass_rate": round(passed / len(expectations), 4)
        }
    }


def grade_manual(path: Path) -> dict:
    text = path.read_text(encoding="utf-8")
    expectations = []

    expectations.append({
        "text": "包含全部11个标准章节",
        "passed": section_count(text) >= 10,
        "evidence": f"检测到 {section_count(text)} 个一级章节"
    })

    expectations.append({
        "text": "V₀ 正确计算为 360 元",
        "passed": contains_near(text, "360", "360.0") and ("V₀" in text or "基准市值" in text),
        "evidence": "文本中是否出现 360 与 V₀/基准市值"
    })

    expectations.append({
        "text": "备用弹药正确计算为 1080 元",
        "passed": contains_near(text, "1080", "1080.0"),
        "evidence": "文本中是否出现 1080"
    })

    expectations.append({
        "text": "明确提到 15% 止损红线",
        "passed": "15%" in text and ("止损" in text or "红线" in text),
        "evidence": "文本中是否同时出现 15% 与止损/红线"
    })

    expectations.append({
        "text": "包含移动止盈规则",
        "passed": "移动止盈" in text and "回撤" in text,
        "evidence": "文本中是否出现移动止盈与回撤"
    })

    expectations.append({
        "text": "说明 100 份取整影响",
        "passed": "100 份" in text and "取整" in text,
        "evidence": "文本中是否出现 100 份与取整"
    })

    passed = sum(1 for e in expectations if e["passed"])
    return {
        "expectations": expectations,
        "summary": {
            "passed": passed,
            "failed": len(expectations) - passed,
            "total": len(expectations),
            "pass_rate": round(passed / len(expectations), 4)
        }
    }


def main():
    if len(sys.argv) != 3:
        print("Usage: grade_iteration_2.py <eval-name> <output-file>")
        sys.exit(1)

    eval_name = sys.argv[1]
    output_file = Path(sys.argv[2])

    if "buy-signal" in eval_name:
        result = grade_buy_signal(output_file)
    elif "sell-signal" in eval_name:
        result = grade_sell_signal(output_file)
    elif "minimal" in eval_name:
        result = grade_minimal(output_file)
    elif "manual" in eval_name:
        result = grade_manual(output_file)
    else:
        print(f"Unknown eval: {eval_name}")
        sys.exit(1)

    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
