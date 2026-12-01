#!/usr/bin/env python3
"""ledger.xlsx <-> JSON。依赖：pip install openpyxl

读：python3 ledger_io.py read  ledger.xlsx  ledger.json
    每个工作表一个数组，每行一个对象；日期写成 YYYY-MM-DD，空格子是 null，公式取缓存值。
写：python3 ledger_io.py write ledger.xlsx  ledger.json  [out.xlsx]
    只重写 JSON 里出现的工作表（按表头列名对齐），其他工作表原样保留；不给 out 就原地覆盖。
    公式会固定成当前数值（openpyxl 不会重算公式）。
"""
import datetime as dt, json, sys
from openpyxl import load_workbook


def cell(v):
    if isinstance(v, dt.datetime):
        return v.strftime('%Y-%m-%d') if v.time() == dt.time(0) else v.isoformat()
    if isinstance(v, dt.date):
        return v.isoformat()
    return v


def uncell(head, v):
    # 日期列（date、*_date）写回成真正的日期格子
    if isinstance(v, str) and (head == 'date' or str(head).endswith('_date')) and len(v) == 10:
        try:
            return dt.date.fromisoformat(v)
        except ValueError:
            pass
    return v


def read(path):
    wb = load_workbook(path, data_only=True, read_only=True)
    out = {}
    for ws in wb.worksheets:
        rows = list(ws.iter_rows(values_only=True))
        if not rows:
            out[ws.title] = []
            continue
        head = [str(h) if h is not None else f'col{i+1}' for i, h in enumerate(rows[0])]
        out[ws.title] = [dict(zip(head, map(cell, r))) for r in rows[1:]
                         if any(v is not None and v != '' for v in r)]
    return out


def write(path, data, dest=None):
    wb, cached = load_workbook(path), load_workbook(path, data_only=True)
    # openpyxl 保存后公式没有缓存值，再读就是空；所以先把所有公式固定成当前数值
    for ws in wb.worksheets:
        for row in ws.iter_rows():
            for c in row:
                if c.data_type == 'f':
                    c.value = cached[ws.title][c.coordinate].value
    for name, rows in data.items():
        ws = wb[name] if name in wb.sheetnames else wb.create_sheet(name)
        head = [c.value for c in ws[1]] if ws.max_row >= 1 and ws[1][0].value is not None else []
        for r in rows:
            for k in r:
                if k not in head:
                    head.append(k)
        ws.delete_rows(1, ws.max_row)
        ws.append(head)
        for r in rows:
            ws.append([uncell(h, r.get(h)) for h in head])
    wb.save(dest or path)


if __name__ == '__main__':
    cmd, xlsx, js = sys.argv[1:4]
    if cmd == 'read':
        with open(js, 'w', encoding='utf-8') as f:
            json.dump(read(xlsx), f, ensure_ascii=False, indent=1, default=str)
    elif cmd == 'write':
        with open(js, encoding='utf-8') as f:
            write(xlsx, json.load(f), sys.argv[4] if len(sys.argv) > 4 else None)
    else:
        sys.exit(__doc__)
