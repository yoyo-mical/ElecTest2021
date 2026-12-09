"""Convert the supplied Code/Recipe workbook to a desktop project catalog."""
import argparse
import json
import re
from pathlib import Path

import openpyxl

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("workbook", type=Path)
parser.add_argument("output", type=Path)
parser.add_argument("--goto-base", choices=("0", "1"))
parser.add_argument("--delay-unit", choices=("seconds", "milliseconds"))
args = parser.parse_args()

book = openpyxl.load_workbook(args.workbook, data_only=True)
headers = {
    "产品": ("产品名称",),
    "Code": ("产品名称", "Code 名称", "默认值（HEX）", "Code 原文"),
    "Recipe": ("产品名称", "测试名称", "引用的 Code 名称", "Recipe 原文"),
}
if all(name in book for name in headers):
    tables = []
    for name, header in headers.items():
        rows = iter(book[name].values)
        if tuple(next(rows, ())) != header:
            parser.error(f"{name} 表头应为 {'、'.join(header)}")
        rows = ([str(cell) if cell is not None else "" for cell in row] for row in rows)
        tables.append([row for row in rows if any(cell.strip() for cell in row)])
    args.output.write_text(json.dumps({"version": 1, "tables": tables}, ensure_ascii=False, indent=2), encoding="utf-8")
    raise SystemExit(0)

if args.goto_base is None or args.delay_unit is None:
    parser.error("转换旧版工作簿时必须明确指定 --goto-base 和 --delay-unit")

# Each entry identifies the module strip and the separate recipe column.
layouts = (
    (52, [(1, 2), (4, 2), (7, 2), (13, 2)], {}, 11),
    (39, [(1, 3), (25, 1)], {"VGHL 12V": (5, 9), "VGHL 10V": (13, 17)}, None),
)

def module(sheet, column, width, header):
    name = str(sheet.cell(1, column).value).strip()
    if not re.fullmatch(r"//(?:VCOM|VGH|VGL|CKH)", name):
        raise ValueError(f"Unexpected module at {sheet.title}!{sheet.cell(1,column).coordinate}")
    lines = [name]
    for row in range(2, header):
        values = [str(sheet.cell(row, col).value).strip()
                  for col in range(column, column + width)
                  if sheet.cell(row, col).value is not None]
        if not values:
            continue
        line = " ".join(values)
        lines.append(line)
        if line == "//END" + name[2:]:
            return "\n".join(lines)
    raise ValueError(f"{sheet.title}: missing end marker for {name}")

if len(book.worksheets) != len(layouts):
    raise ValueError("Expected the two sheets from code recipe.xlsx")
products = {}
for sheet, (header, common, variants, extra_column) in zip(book, layouts):
    tests = {}
    for col in range(1, sheet.max_column + 1):
        title = sheet.cell(header, col).value
        if title is None:
            continue
        title = str(title).strip()
        strips = common + [(c, 3) for c in variants.get(title, ())]
        script = "\n\n".join(module(sheet, c, w, header) for c, w in sorted(strips))
        lines = []
        for row in range(header + 1, sheet.max_row + 1):
            cell = sheet.cell(row, col)
            if cell.value is None:
                continue
            line = str(cell.value).strip()
            goto = re.fullmatch(r"Goto\s+(\d+)\s+(\d+)", line)
            if goto and args.goto_base == "0":
                line = f"Goto {int(goto[1])+1} {goto[2]}"
            if args.delay_unit == "milliseconds" and line.startswith("Delay "):
                line = "DelayMs " + line[6:]
            lines.append(line)
        if lines:
            tests[title] = {"script": script, "recipe": "\n".join(lines)}
    if extra_column and any(sheet.cell(row, extra_column).value is not None
                            for row in range(header + 1, sheet.max_row + 1)):
        print(f"{sheet.title}: K列有独立配方单元格，请确认归属后手工加入对应 Recipe。")
    products[sheet.title] = tests

with args.output.open("x", encoding="utf-8") as output:
    json.dump({"products": products}, output, ensure_ascii=False, indent=2)
    output.write("\n")
