/**
 * 通用 Excel 兼容 CSV 导出工具（UTF-8 BOM，Excel/WPS 双击打开中文不乱码，且防公式注入）。
 */
const escapeCsvCell = (val: unknown): string => {
  if (val === null || val === undefined) return '';
  let s = String(val).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  // 防止 Excel 将以 = + - @ 开头的用户输入当作公式执行
  if (/^[=+\-@]/.test(s)) {
    s = `'${s}`;
  }
  if (/[",\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
};

export const exportToCsvExcel = (
  filename: string,
  headers: string[],
  rows: unknown[][]
) => {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(','))
  ];
  const content = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

export const todayStamp = (): string => {
  const d = new Date();
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`;
};
