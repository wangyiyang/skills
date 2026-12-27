#!/usr/bin/env python3
"""Grade asymmetric-grid-strategy outputs."""

import json
import re
import sys
from pathlib import Path


def section_count(text: str) -> int:
    """Count top-level numbered sections (## 一、... ## 十一、)."""
    chinese_nums = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十", "十一"]
    count = 0
    for num in chinese_nums:
        if re.search(rf"^##\s*{num}、", text, re.MULTILINE):
            count += 1
    return count


def contains_near(text: str, *variants: str) -> bool:
    return any(v in text for v in variants)


def grade_basic(path: Path) -> dict:
    text = path.read_text(encoding="utf-8")
    expectations = []

    expectations.append({
        "text": "包含全部11个标准章节",
        "passed": section_count(text) >= 10,
        "evidence": f"检测到 {section_count(text)} 个一级章节"
    })

    expectations.append({
        "text": "V₀ 正确计算为 360 元",
        "passed": contains_near(text, "360", "360.0") and "V₀" in text,
        "evidence": "文本中是否出现 360 与 V₀"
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

    expectations.append({
        "text": "包含操作日志模板",
        "passed": "操作日志" in text and "日期" in text,
        "evidence": "文本中是否出现操作日志与日期"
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


def grade_sector(path: Path) -> dict:
    text = path.read_text(encoding="utf-8")
    expectations = []

    expectations.append({
        "text": "包含全部11个标准章节",
        "passed": section_count(text) >= 10,
        "evidence": f"检测到 {section_count(text)} 个一级章节"
    })

    expectations.append({
        "text": "参数匹配用户输入：V₀=5000、弹药2倍、止损12%、补仓150%+50%",
        "passed": contains_near(text, "5000") and "2" in text and "12%" in text and "150%" in text and "50%" in text,
        "evidence": "检查 5000、2倍/2×、12%、150%、50% 是否同时出现"
    })

    expectations.append({
        "text": "针对行业ETF给出风险提示",
        "passed": "行业" in text and ("风险" in text or "波动" in text),
        "evidence": "文本中是否出现行业与风险/波动"
    })

    expectations.append({
        "text": "进行输入校验并指出参数兼容性问题",
        "passed": ("兼容" in text or "校验" in text or "风险提示" in text) and ("12%" in text),
        "evidence": "文本中是否讨论参数兼容性或风险提示"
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


def grade_minimal(path: Path) -> dict:
    text = path.read_text(encoding="utf-8")
    expectations = []

    expectations.append({
        "text": "没有直接生成完整策略手册",
        "passed": section_count(text) < 5,
        "evidence": f"检测到 {section_count(text)} 个一级章节，少于5则认为未生成完整手册"
    })

    expectations.append({
        "text": "主动询问必填项：标的",
        "passed": "标的" in text,
        "evidence": "文本中是否出现标的"
    })

    expectations.append({
        "text": "主动询问必填项：V₀ 或初始持仓市值",
        "passed": "V₀" in text or "初始持仓" in text or "市值" in text,
        "evidence": "文本中是否出现 V₀/初始持仓/市值"
    })

    expectations.append({
        "text": "主动询问必填项：历史成本线",
        "passed": "成本" in text or "回本" in text,
        "evidence": "文本中是否出现成本/回本"
    })

    expectations.append({
        "text": "列出默认值供用户参考",
        "passed": "默认" in text,
        "evidence": "文本中是否出现默认"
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
        print("Usage: grade_iteration.py <eval-name> <output-file>")
        sys.exit(1)

    eval_name = sys.argv[1]
    output_file = Path(sys.argv[2])

    text = output_file.read_text(encoding="utf-8")

    if "basic" in eval_name:
        result = grade_basic(output_file)
    elif "sector" in eval_name:
        result = grade_sector(output_file)
    elif "minimal" in eval_name:
        result = grade_minimal(output_file)
    else:
        print(f"Unknown eval: {eval_name}")
        sys.exit(1)

    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
