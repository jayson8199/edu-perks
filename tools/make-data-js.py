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
VALUE_TEXT_FIELDS = ("regular_access", "student_extra", "free_duration")
OFFER_KINDS = {"bundle", "student_free", "limited_free", "student_discount", "public_free", "unconfirmed"}
VERIFICATION_ROUTES = {"school_email", "github", "partner", "document", "mixed", "none", "unclear"}


def validate_https_url(url, label):
    try:
        parts = urlsplit(url)
        valid_url = (
            isinstance(url, str) and url.startswith("https://") and parts.scheme == "https"
            and bool(parts.hostname) and not parts.username
            and not parts.password and not any(c.isspace() for c in url)
        )
        parts.port
    except (AttributeError, TypeError, ValueError) as exc:
        raise ValueError(f"{label}格式无效。") from exc
    if not valid_url:
        raise ValueError(f"{label}必须是有效的 https:// 官方网址。")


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
        validate_https_url(item["official_url"], f"{label}的 official_url ")
        if "offer_kind" in item and (not isinstance(item["offer_kind"], str) or item["offer_kind"] not in OFFER_KINDS):
            raise ValueError(f"{label}的 offer_kind 必须为支持的权益类型。")
        for key in VALUE_TEXT_FIELDS:
            if key in item and (not isinstance(item[key], str) or not item[key].strip()):
                raise ValueError(f"{label}的 {key} 必须为非空字符串。")
        for key in ("value_label", "verification_note"):
            if key in item and (not isinstance(item[key], str) or not item[key].strip()):
                raise ValueError(f"{label}的 {key} 必须为非空字符串。")
        if "verification_route" in item and (not isinstance(item["verification_route"], str) or item["verification_route"] not in VERIFICATION_ROUTES):
            raise ValueError(f"{label}的 verification_route 不支持。")
        if "discount_percent" in item:
            percent = item["discount_percent"]
            if type(percent) not in (int, float) or not 0 < percent <= 100 or item.get("offer_kind") != "student_discount":
                raise ValueError(f"{label}的 discount_percent 必须是学生折扣的有效百分比。")
        if "free_months" in item:
            if type(item["free_months"]) is not int or item["free_months"] <= 0 or item.get("offer_kind") not in {"student_free", "limited_free"}:
                raise ValueError(f"{label}的 free_months 必须是学生免费权益或额度的正整数月数。")
        if "value_sources" in item:
            if not isinstance(item["value_sources"], list):
                raise ValueError(f"{label}的 value_sources 必须为网址数组。")
            for url in item["value_sources"]:
                validate_https_url(url, f"{label}的 value_sources 网址")
        if "value_checked" in item:
            checked = item["value_checked"]
            if not isinstance(checked, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", checked):
                raise ValueError(f"{label}的 value_checked 必须为 YYYY-MM-DD。")
            try:
                date.fromisoformat(checked)
            except ValueError as exc:
                raise ValueError(f"{label}的 value_checked 不是有效日期。") from exc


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
