import { useState, useLayoutEffect, type KeyboardEvent } from "react";
import {
  Cpu,
  MemoryStick,
  HardDrive,
  Microchip,
  Monitor,
  Keyboard,
  Wifi,
  PcCase,
  CircuitBoard,
  Fan,
  PlugZap,
  Package,
  Printer,
  Volume2,
  ShieldCheck,
  X,
  Plus,
  Search,
  Undo2,
  Redo2,
  Layers,
} from "lucide-react";
import { type Line, line, lineError, money, pasteRows, pretty } from "./model";

const parts: [RegExp, string, typeof Cpu][] = [
  [
    /^(mb|m b|mother|mobo)|\b(h[1-7]\d\d|b[45678]\d\d|z[56789]\d\d)\b/i,
    "Motherboard",
    CircuitBoard,
  ],
  [
    /^(procc?|cpu|intel|amd|core|i[3579]|ryzen)|\b(ryzen|i[3579]|pentium|celeron)\b/i,
    "Processor",
    Cpu,
  ],
  [/ssd|hdd|nvme|hard disk|sata/i, "Storage", HardDrive],
  [/keyboard|key mouse|key board|\bmouse\b|kbm/i, "Keyboard & mouse", Keyboard],
  [/graphic|geforce|rtx|gtx|radeon|gpu/i, "Graphics", Microchip],
  [/ram|ddr|\b\d+\s?gb\s?d[345]/i, "Memory", MemoryStick],
  [/cabinet|case|cabnit/i, "Cabinet", PcCase],
  [/wifi|wi-fi|wi fi/i, "Wi-Fi", Wifi],
  [/monitor|\bled\b|\blcd\b/i, "Monitor", Monitor],
  [/cooler|fan|aio/i, "Cooling", Fan],
  [/smps|power supply|ups|psu/i, "Power", PlugZap],
  [/printer|laserjet/i, "Printer", Printer],
  [/speaker/i, "Audio", Volume2],
  [/antivirus|secure/i, "Security", ShieldCheck],
];
export function focusCell(row: number, col: number) {
  const el = document.getElementById(
    "cell-" + row + "-" + col,
  ) as HTMLInputElement | null;
  el?.focus();
  el?.select();
}
export function Sheet({
  lines,
  update,
  addPart,
  undo,
  redo,
  saveBuild,
}: {
  lines: Line[];
  update: (v: Line[], key?: string) => void;
  addPart: () => void;
  undo?: () => void;
  redo?: () => void;
  saveBuild: () => void;
}) {
  const [focus, setFocus] = useState("");
  useLayoutEffect(() => {
    if (focus)
      (document.getElementById(focus) as HTMLInputElement | null)?.select();
  }, [focus]);
  function go(i: number, j: number) {
    requestAnimationFrame(() => focusCell(i, j));
  }
  function insert(i: number) {
    update(lines.toSpliced(i, 0, line()));
    go(i, 0);
  }
  function remove(i: number, j: number) {
    update(lines.toSpliced(i, 1));
    if (lines.length > 1) go(Math.min(lines.length - 2, i), j);
    else document.getElementById("add-row")?.focus();
  }
  function keys(e: KeyboardEvent<HTMLInputElement>, i: number, j: number) {
    const a = e.currentTarget;
    const selected =
      a.selectionStart === 0 && a.selectionEnd === a.value.length;
    const key = e.key;
    if (key === "Enter" && e.ctrlKey) insert(i + 1);
    else if (key === "Delete" && e.ctrlKey) remove(i, j);
    else if (key === "F2") a.setSelectionRange(a.value.length, a.value.length);
    else if (key === "Escape") a.select();
    else if (key === "ArrowDown" || key === "ArrowUp" || key === "Enter") {
      const n =
        i + (key === "ArrowUp" || (key === "Enter" && e.shiftKey) ? -1 : 1);
      if (n === lines.length && key === "Enter") insert(n);
      else if (n >= 0 && n < lines.length) focusCell(n, j);
    } else if (
      key === "ArrowLeft" &&
      (selected || a.selectionEnd === 0) &&
      j > 0
    )
      focusCell(i, j - 1);
    else if (
      key === "ArrowRight" &&
      (selected || a.selectionStart === a.value.length) &&
      j < 2
    )
      focusCell(i, j + 1);
    else if (key === "Tab" && j === 2 && !e.shiftKey && i < lines.length - 1)
      focusCell(i + 1, 0);
    else if (key === "Tab" && j === 0 && e.shiftKey && i > 0)
      focusCell(i - 1, 2);
    else return;
    e.preventDefault();
  }
  return (
    <>
      <div className="grid-scroll">
        <table className="sheet">
          <colgroup>
            <col />
            <col />
            <col />
            <col />
            <col />
            <col />
            <col />
          </colgroup>
          <thead>
            <tr>
              <th>#</th>
              <th>Component</th>
              <th>Part description</th>
              <th>Qty</th>
              <th>Rate (₹)</th>
              <th>Amount</th>
              <th aria-label="Remove" />
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => {
              const [, kind, Icon] = parts.find(([re]) =>
                re.test(l.name.trim()),
              ) ?? [null, "Other", Package];
              const err = lineError(l);
              return (
                <tr key={l.id} className={l.qty === "0" ? "optional" : ""}>
                  <td>{i + 1}</td>
                  <td>
                    <div className="kind">
                      <Icon />
                      {kind}
                    </div>
                  </td>
                  {(["name", "qty", "rate"] as const).map((k, j) => {
                    const id = "cell-" + i + "-" + j;
                    return (
                      <td key={k}>
                        <input
                          aria-label={
                            ["Part", "Quantity", "Rate"][j] + " " + (i + 1)
                          }
                          id={id}
                          title={
                            j === 0
                              ? l.name
                              : j === 1
                                ? "Set 0 to exclude from print"
                                : "Rate in rupees"
                          }
                          spellCheck={false}
                          autoComplete="off"
                          inputMode={j === 0 ? "text" : "decimal"}
                          placeholder={j === 0 ? "Enter part name" : "—"}
                          value={
                            k === "rate" && focus !== id ? pretty(l[k]) : l[k]
                          }
                          aria-invalid={err === k}
                          onKeyDown={(e) => keys(e, i, j)}
                          onFocus={() => setFocus(id)}
                          onBlur={() => setFocus("")}
                          onPaste={(e) => {
                            const str = e.clipboardData.getData("text/plain");
                            if (/[\n\t]/.test(str)) {
                              e.preventDefault();
                              update(pasteRows(lines, i, j, str));
                            }
                          }}
                          onChange={(e) => {
                            const v = e.target.value;
                            update(
                              lines.toSpliced(i, 1, {
                                ...l,
                                [k]: j === 0 ? v : v.replace(/[₹,\s]/g, ""),
                              }),
                              id,
                            );
                          }}
                        />
                      </td>
                    );
                  })}
                  <td>
                    {err
                      ? "—"
                      : +l.qty === 0
                        ? "Excluded"
                        : money(Math.round(+l.rate * 100) * +l.qty)}
                  </td>
                  <td>
                    <button
                      className="icon remove"
                      tabIndex={-1}
                      title={"Remove row " + (i + 1) + " (Ctrl+Delete)"}
                      aria-label={"Remove row " + (i + 1)}
                      onClick={() => remove(i, 0)}
                    >
                      <X />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="row-tools">
          <button id="add-row" onClick={() => insert(lines.length)}>
            <Plus />
            Add row
          </button>
          <button onClick={addPart}>
            <Search />
            Find part <kbd>F4</kbd>
          </button>
          <span className="spacer" />
          <button
            className="icon"
            title="Undo (Ctrl+Z)"
            disabled={!undo}
            onClick={undo}
          >
            <Undo2 />
          </button>
          <button
            className="icon"
            title="Redo (Ctrl+Y)"
            disabled={!redo}
            onClick={redo}
          >
            <Redo2 />
          </button>
          <i />
          <button onClick={saveBuild}>
            <Layers />
            Save build
          </button>
        </div>
      </div>
    </>
  );
}
