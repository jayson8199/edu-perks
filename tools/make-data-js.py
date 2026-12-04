#!/usr/bin/env python3
"""从项目内的 JSON 生成可供 file:// 页面使用的 data.js（仅标准库）。"""

from datetime import date
import json
import os
from pathlib import Path
import re
import sys
import tempfile
from urllib.parse import urlsplit


TEXT_FIELDS = (
    "id", "name", "category", "vendor", "benefit", "eligibility",
    "verify_method", "official_url", "price_after", "thailand",
    "thailand_note", "notes", "last_checked", "status",
)
REQUIRED_FIELDS = TEXT_FIELDS + ("school_email_only",)


def validate(data):
    if not isinstance(data, list):
        raise ValueError("JSON 顶层必须是数组。")
    seen = set()
    for index, item in enumerate(data, 1):
        label = f"第 {index} 条"
        if not isinstance(item, dict):
            raise ValueError(f"{label}必须是对象。")
        missing = [key for key in REQUIRED_FIELDS if key not in item]
        if missing:
            raise ValueError(f"{label}缺少字段：{', '.join(missing)}")
        for key in TEXT_FIELDS:
            if not isinstance(item[key], str):
                raise ValueError(f"{label}的 {key} 必须是字符串。")
            if key != "notes" and not item[key].strip():
                raise ValueError(f"{label}的 {key} 不能为空。")
        if item["id"] in seen:
            raise ValueError(f"{label}的 id 重复：{item['id']}")
        seen.add(item["id"])
        if type(item["school_email_only"]) is not bool:
            raise ValueError(f"{label}的 school_email_only 必须为 true 或 false。")
        if item["thailand"] not in {"yes", "no", "unclear"}:
            raise ValueError(f"{label}的 thailand 必须为 yes、no 或 unclear。")
        if item["status"] not in {"verified", "uncertain"}:
            raise ValueError(f"{label}的 status 必须为 verified 或 uncertain。")
        if item["status"] == "uncertain":
            reason = item.get("uncertain_reason")
            if not isinstance(reason, str) or not reason.strip():
                raise ValueError(f"{label}为存疑条目，必须填写 uncertain_reason。")
        checked = item["last_checked"]
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", checked):
            raise ValueError(f"{label}的 last_checked 必须为 YYYY-MM-DD。")
        try:
            date.fromisoformat(checked)
        except ValueError as exc:
            raise ValueError(f"{label}的 last_checked 不是有效日期。") from exc
        url = item["official_url"]
        try:
            parts = urlsplit(url)
            valid_url = (
                url.startswith("https://") and parts.scheme == "https"
                and bool(parts.hostname) and not parts.username
                and not parts.password and not any(c.isspace() for c in url)
            )
            # 读取 port 也会检查异常端口或格式错误。
            parts.port
        except ValueError as exc:
            raise ValueError(f"{label}的 official_url 格式无效。") from exc
        if not valid_url:
            raise ValueError(f"{label}的 official_url 必须是有效的 https:// 官方网址。")


def main():
    root = Path(__file__).resolve().parent.parent
    source = root / "data" / "edu-perks.json"
    target = root / "data" / "data.js"
    temporary = None
    try:
        data = json.loads(source.read_text(encoding="utf-8-sig"))
        validate(data)
        content = "window.EDU_PERKS = " + json.dumps(
            data, ensure_ascii=False, indent=2, allow_nan=False
        ) + ";\n"
        # 先完成读取、校验和序列化，再原子替换，失败时保留旧 data.js。
        with tempfile.NamedTemporaryFile(
            mode="w", encoding="utf-8", newline="\n", dir=target.parent,
            prefix=".data-", suffix=".tmp", delete=False,
        ) as stream:
            temporary = Path(stream.name)
            stream.write(content)
        os.replace(temporary, target)
    except (OSError, ValueError) as exc:
        print(f"生成失败：{exc}\n请修正 {source} 后重试；旧 data.js 未被覆盖。", file=sys.stderr)
        return 1
    finally:
        if temporary is not None:
            try:
                temporary.unlink(missing_ok=True)
            except OSError:
                pass
    print(f"已生成 {target}，共 {len(data)} 条（UTF-8，无 BOM）。")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
