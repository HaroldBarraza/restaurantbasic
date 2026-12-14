import ExcelJS from 'exceljs';

/* ============ Paleta y helpers ============ */
const C = {
  ink: 'FF1A1714',
  gold: 'FFB8935A',
  goldLight: 'FFD4B181',
  goldSoft: 'FFF4E9D8',
  cream: 'FFFAF7F2',
  creamDark: 'FFF0EBE3',
  white: 'FFFFFFFF',
  stone: 'FF57534E',
  stoneLight: 'FFE7E5E4',
  stoneLighter: 'FFF5F5F4',
  green: 'FF047857',
  greenBg: 'FFD1FAE5',
  amber: 'FFB45309',
  amberBg: 'FFFEF3C7',
  blue: 'FF1D4ED8',
  blueBg: 'FFDBEAFE',
  red: 'FF991B1B',
  redBg: 'FFFEE2E2',
};

const thin = { style: 'thin', color: { argb: C.stoneLight } };
const medium = { style: 'medium', color: { argb: C.ink } };
const B = { top: thin, bottom: thin, left: thin, right: thin };

const estadoCfg = {
  pendiente: { bg: C.amberBg, fg: C.amber, label: 'PENDIENTE' },
  preparando: { bg: C.blueBg, fg: C.blue, label: 'PREPARANDO' },
  listo: { bg: C.greenBg, fg: C.green, label: 'LISTO' },
  entregado: { bg: C.stoneLighter, fg: C.stone, label: 'ENTREGADO' },
};

const money = (n) => Number(n || 0);
const nowStr = () => {
  const d = new Date();
  return d.toLocaleDateString('es-PE') + ' ' +
    d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
};

/* ============ Estadísticas ============ */
function computeStats(list) {
  let totalPlatos = 0, totalFacturado = 0, totalCobrado = 0;
  const porPlato = {}, porMesa = {};
  const porEstado = { pendiente: 0, preparando: 0, listo: 0, entregado: 0 };

  list.forEach((o) => {
    const sub = (o.items || []).reduce((s, it) => s + it.precio * it.cantidad, 0);
    totalFacturado += sub;
    if (o.pagado) totalCobrado += sub;
    porEstado[o.estado] = (porEstado[o.estado] || 0) + 1;

    const mesa = String(o.mesa);
    if (!porMesa[mesa]) porMesa[mesa] = { pedidos: 0, facturado: 0, cobrado: 0 };
    porMesa[mesa].pedidos++;
    porMesa[mesa].facturado += sub;
    if (o.pagado) porMesa[mesa].cobrado += sub;

    (o.items || []).forEach((it) => {
      totalPlatos += it.cantidad;
      if (!porPlato[it.nombre]) porPlato[it.nombre] = { cantidad: 0, ingresos: 0 };
      porPlato[it.nombre].cantidad += it.cantidad;
      porPlato[it.nombre].ingresos += it.precio * it.cantidad;
    });
  });

  return {
    totalPedidos: list.length,
    totalPlatos,
    totalFacturado,
    totalCobrado,
    totalPendiente: totalFacturado - totalCobrado,
    porPlato,
    porMesa,
    porEstado,
  };
}

/* ============ Hojas ============ */

function buildResumen(wb, { tipo, restaurante, stats }) {
  const ws = wb.addWorksheet('Resumen', {
    properties: { defaultRowHeight: 24, tabColor: { argb: C.gold } },
    views: [{ showGridLines: false }],
  });
  ws.columns = [
    { width: 3 }, { width: 32 }, { width: 20 }, { width: 3 },
    { width: 32 }, { width: 20 }, { width: 3 },
  ];

  // Título
  ws.mergeCells('B2:F2');
  const t = ws.getCell('B2');
  t.value = (restaurante || 'RESTAURANTE').toUpperCase();
  t.font = { name: 'Georgia', size: 24, bold: true, color: { argb: C.ink } };
  t.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(2).height = 40;

  ws.mergeCells('B3:F3');
  const s = ws.getCell('B3');
  s.value = `Reporte diario · ${tipo.toUpperCase()}`;
  s.font = { name: 'Calibri', size: 12, italic: true, color: { argb: C.gold } };
  s.alignment = { horizontal: 'center' };

  ws.mergeCells('B4:F4');
  const d = ws.getCell('B4');
  d.value = `Generado el ${nowStr()}`;
  d.font = { name: 'Calibri', size: 10, color: { argb: C.stone } };
  d.alignment = { horizontal: 'center' };

  ws.mergeCells('B5:F5');
  ws.getCell('B5').border = { bottom: medium };

  let row = 7;

  // === INDICADORES ===
  ws.mergeCells(`B${row}:F${row}`);
  const sec = ws.getCell(`B${row}`);
  sec.value = 'INDICADORES DEL DÍA';
  sec.font = { name: 'Calibri', size: 11, bold: true, color: { argb: C.ink } };
  sec.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.goldLight } };
  sec.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
  sec.border = B;
  ws.getRow(row).height = 28;
  row++;

  const kpis = [
    ['Pedidos registrados', stats.totalPedidos, C.ink],
    ['Platos vendidos', stats.totalPlatos, C.ink],
    ['Total facturado (S/)', money(stats.totalFacturado), C.ink],
    ['Total cobrado (S/)', money(stats.totalCobrado), C.green],
    ['Total pendiente (S/)', money(stats.totalPendiente),
      stats.totalPendiente > 0 ? C.red : C.stone],
  ];

  kpis.forEach(([label, value, color]) => {
    ws.mergeCells(`B${row}:C${row}`);
    const lc = ws.getCell(`B${row}`);
    lc.value = label;
    lc.font = { name: 'Calibri', size: 11, color: { argb: C.stone } };
    lc.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
    lc.border = B;

    ws.mergeCells(`D${row}:F${row}`);
    const vc = ws.getCell(`D${row}`);
    vc.value = value;
    vc.font = { name: 'Calibri', size: 12, bold: true, color: { argb: color } };
    vc.alignment = { horizontal: 'right', vertical: 'middle', indent: 1 };
    vc.border = B;
    if (typeof value === 'number' && label.includes('S/')) {
      vc.numFmt = '#,##0.00';
    }
    ws.getRow(row).height = 26;
    row++;
  });

  row += 1;

  // === ESTADO COCINA ===
  ws.mergeCells(`B${row}:F${row}`);
  const sec2 = ws.getCell(`B${row}`);
  sec2.value = 'DISTRIBUCIÓN POR ESTADO (COCINA)';
  sec2.font = { name: 'Calibri', size: 11, bold: true, color: { argb: C.ink } };
  sec2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.goldLight } };
  sec2.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
  sec2.border = B;
  ws.getRow(row).height = 28;
  row++;

  ws.mergeCells(`B${row}:C${row}`);
  const h1 = ws.getCell(`B${row}`);
  h1.value = 'Estado';
  h1.font = { name: 'Calibri', size: 10, bold: true, color: { argb: C.white } };
  h1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.ink } };
  h1.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
  h1.border = B;

  ws.mergeCells(`D${row}:F${row}`);
  const h2 = ws.getCell(`D${row}`);
  h2.value = 'Pedidos';
  h2.font = { name: 'Calibri', size: 10, bold: true, color: { argb: C.white } };
  h2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.ink } };
  h2.alignment = { horizontal: 'right', vertical: 'middle', indent: 1 };
  h2.border = B;
  row++;

  Object.entries(stats.porEstado).forEach(([estado, cant]) => {
    const st = estadoCfg[estado] || estadoCfg.pendiente;
    ws.mergeCells(`B${row}:C${row}`);
    const lc = ws.getCell(`B${row}`);
    lc.value = st.label;
    lc.font = { name: 'Calibri', size: 10, bold: true, color: { argb: st.fg } };
    lc.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: st.bg } };
    lc.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
    lc.border = B;

    ws.mergeCells(`D${row}:F${row}`);
    const vc = ws.getCell(`D${row}`);
    vc.value = cant;
    vc.font = { name: 'Calibri', size: 11, bold: true, color: { argb: C.ink } };
    vc.alignment = { horizontal: 'right', vertical: 'middle', indent: 1 };
    vc.border = B;
    ws.getRow(row).height = 24;
    row++;
  });

  row += 1;

  // Pie
  ws.mergeCells(`B${row}:F${row}`);
  const foot = ws.getCell(`B${row}`);
  foot.value = 'Documento generado automáticamente · Sistema de pedidos QR';
  foot.font = { name: 'Calibri', size: 9, italic: true, color: { argb: C.stone } };
  foot.alignment = { horizontal: 'center' };
}

function buildLibro(wb, list) {
  const ws = wb.addWorksheet('Libro de pedidos', {
    properties: { defaultRowHeight: 20, tabColor: { argb: C.ink } },
    views: [{ state: 'frozen', ySplit: 4 }],
  });
  ws.columns = [
    { width: 6 },   // A: #
    { width: 12 },  // B: Fecha
    { width: 8 },   // C: Hora
    { width: 7 },   // D: Mesa
    { width: 30 },  // E: Plato
    { width: 7 },   // F: Cant
    { width: 22 },  // G: Notas
    { width: 11 },  // H: P.Unit
    { width: 11 },  // I: Subtotal
    { width: 14 },  // J: Estado
    { width: 10 },  // K: Pagado
  ];

  // Título
  ws.mergeCells('A1:K1');
  const t = ws.getCell('A1');
  t.value = 'LIBRO DE PEDIDOS';
  t.font = { name: 'Georgia', size: 16, bold: true, color: { argb: C.ink } };
  t.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
  ws.getRow(1).height = 30;

  ws.mergeCells('A2:K2');
  const sub = ws.getCell('A2');
  sub.value = `Detalle completo · ${list.length} pedido${list.length !== 1 ? 's' : ''}`;
  sub.font = { name: 'Calibri', size: 10, italic: true, color: { argb: C.stone } };
  sub.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };

  // Header
  const headers = [
    'N°', 'Fecha', 'Hora', 'Mesa', 'Plato', 'Cant.',
    'Notas', 'P. Unit. (S/)', 'Subtotal (S/)', 'Estado', 'Pagado',
  ];
  const headerRow = ws.getRow(4);
  headers.forEach((h, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = h;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: C.white } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.ink } };
    cell.alignment = {
      horizontal: ['E', 'G'].includes(String.fromCharCode(65 + i)) ? 'left' : 'center',
      vertical: 'middle',
      wrapText: true,
    };
    cell.border = B;
  });
  headerRow.height = 30;

  // Filas
  let row = 5;
  list.forEach((o, idx) => {
    const fecha = new Date(o.creadoEn);
    const fechaStr = fecha.toLocaleDateString('es-PE');
    const horaStr = fecha.toLocaleTimeString('es-PE', {
      hour: '2-digit', minute: '2-digit',
    });
    const st = estadoCfg[o.estado] || estadoCfg.pendiente;
    const items = o.items || [];
    const firstRowOfOrder = row;

    items.forEach((it, i) => {
      const sub = it.precio * it.cantidad;
      const r = ws.getRow(row);

      // Solo poner número/fecha/hora en la primera fila del pedido
      r.getCell(1).value = i === 0 ? idx + 1 : '';
      r.getCell(2).value = i === 0 ? fechaStr : '';
      r.getCell(3).value = i === 0 ? horaStr : '';
      r.getCell(4).value = i === 0 ? `Mesa ${o.mesa}` : '';
      r.getCell(5).value = it.nombre;
      r.getCell(6).value = it.cantidad;
      r.getCell(7).value = it.notas || '';
      r.getCell(8).value = it.precio;
      r.getCell(9).value = sub;
      r.getCell(10).value = i === 0 ? st.label : '';
      r.getCell(11).value = i === 0 ? (o.pagado ? 'SÍ' : 'NO') : '';

      // Estilos
      for (let c = 1; c <= 11; c++) {
        const cell = r.getCell(c);
        cell.border = B;
        cell.font = { name: 'Calibri', size: 10, color: { argb: C.ink } };
        cell.alignment = {
          horizontal: [5, 7].includes(c) ? 'left' : 'center',
          vertical: 'middle',
          wrapText: c === 7,
          indent: [5, 7].includes(c) ? 1 : 0,
        };
        if (c === 8 || c === 9) {
          cell.numFmt = '#,##0.00';
          cell.alignment = { horizontal: 'right', vertical: 'middle', indent: 1 };
        }
      }

      // Estado con color
      if (i === 0) {
        const stCell = r.getCell(10);
        stCell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: st.fg } };
        stCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: st.bg } };
      }
      if (i === 0) {
        const pgCell = r.getCell(11);
        if (o.pagado) {
          pgCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: C.green } };
          pgCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.greenBg } };
        } else {
          pgCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: C.red } };
          pgCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.redBg } };
        }
      }

      r.height = 20;
      row++;
    });

    // Línea divisora entre pedidos
    if (idx < list.length - 1) {
      const sep = ws.getRow(row);
      for (let c = 1; c <= 11; c++) {
        sep.getCell(c).border = { top: { style: 'dashed', color: { argb: C.stoneLight } } };
      }
      sep.height = 8;
      row++;
    }
  });

  // Total general
  const totalGeneral = list.reduce(
    (s, o) => s + (o.items || []).reduce((ss, it) => ss + it.precio * it.cantidad, 0),
    0
  );
  const totalRow = ws.getRow(row + 1);
  ws.mergeCells(`A${row + 1}:H${row + 1}`);
  const tLabel = ws.getCell(`A${row + 1}`);
  tLabel.value = 'TOTAL GENERAL';
  tLabel.font = { name: 'Calibri', size: 11, bold: true, color: { argb: C.ink } };
  tLabel.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.goldLight } };
  tLabel.alignment = { horizontal: 'right', vertical: 'middle', indent: 1 };
  tLabel.border = B;

  const tVal = ws.getCell(`I${row + 1}`);
  tVal.value = totalGeneral;
  tVal.numFmt = '#,##0.00';
  tVal.font = { name: 'Calibri', size: 12, bold: true, color: { argb: C.ink } };
  tVal.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.goldLight } };
  tVal.alignment = { horizontal: 'right', vertical: 'middle', indent: 1 };
  tVal.border = B;

  ws.getCell(`J${row + 1}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.goldLight } };
  ws.getCell(`J${row + 1}`).border = B;
  ws.getCell(`K${row + 1}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.goldLight } };
  ws.getCell(`K${row + 1}`).border = B;
  totalRow.height = 28;
}

function buildPorPlato(wb, { porPlato, totalPlatos, totalFacturado }) {
  const ws = wb.addWorksheet('Por plato', {
    properties: { defaultRowHeight: 22, tabColor: { argb: C.green } },
    views: [{ showGridLines: false }],
  });
  ws.columns = [
    { width: 6 },   // #
    { width: 34 },  // Plato
    { width: 14 },  // Cantidad
    { width: 16 },  // Ingresos
    { width: 12 },  // %
  ];

  ws.mergeCells('A1:E1');
  const t = ws.getCell('A1');
  t.value = 'RANKING DE PLATOS';
  t.font = { name: 'Georgia', size: 16, bold: true, color: { argb: C.ink } };
  t.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
  ws.getRow(1).height = 30;

  ws.mergeCells('A2:E2');
  const sub = ws.getCell('A2');
  sub.value = 'Ordenado por ingresos · Participación sobre el total facturado';
  sub.font = { name: 'Calibri', size: 10, italic: true, color: { argb: C.stone } };
  sub.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };

  // Header
  const headers = ['#', 'Plato', 'Cantidad', 'Ingresos (S/)', '% del total'];
  const hr = ws.getRow(4);
  headers.forEach((h, i) => {
    const cell = hr.getCell(i + 1);
    cell.value = h;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: C.white } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.ink } };
    cell.alignment = {
      horizontal: i === 1 ? 'left' : 'center',
      vertical: 'middle',
      indent: i === 1 ? 1 : 0,
    };
    cell.border = B;
  });
  hr.height = 28;

  const sorted = Object.entries(porPlato)
    .sort((a, b) => b[1].ingresos - a[1].ingresos);

  let row = 5;
  sorted.forEach(([nombre, d], i) => {
    const r = ws.getRow(row);
    r.getCell(1).value = i + 1;
    r.getCell(2).value = nombre;
    r.getCell(3).value = d.cantidad;
    r.getCell(4).value = d.ingresos;
    r.getCell(5).value = totalFacturado > 0 ? d.ingresos / totalFacturado : 0;

    // Estilos
    for (let c = 1; c <= 5; c++) {
      const cell = r.getCell(c);
      cell.border = B;
      cell.font = { name: 'Calibri', size: 10, color: { argb: C.ink } };
      cell.alignment = {
        horizontal: c === 2 ? 'left' : c === 1 ? 'center' : 'right',
        vertical: 'middle',
        indent: c === 2 || c > 2 ? 1 : 0,
      };
    }
    r.getCell(4).numFmt = '#,##0.00';
    r.getCell(5).numFmt = '0.0%';

    // Alternar fondo
    if (i % 2 === 1) {
      for (let c = 1; c <= 5; c++) {
        r.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.stoneLighter } };
      }
    }
    r.height = 22;
    row++;
  });

  // Total
  const tr = ws.getRow(row);
  ws.mergeCells(`A${row}:B${row}`);
  const tl = ws.getCell(`A${row}`);
  tl.value = 'TOTAL';
  tl.font = { name: 'Calibri', size: 11, bold: true, color: { argb: C.ink } };
  tl.alignment = { horizontal: 'right', vertical: 'middle', indent: 1 };
  tl.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.goldLight } };
  tl.border = B;

  tr.getCell(3).value = totalPlatos;
  tr.getCell(4).value = totalFacturado;
  tr.getCell(5).value = 1;

  [3, 4, 5].forEach((c) => {
    const cell = tr.getCell(c);
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: C.ink } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.goldLight } };
    cell.alignment = { horizontal: 'right', vertical: 'middle', indent: 1 };
    cell.border = B;
  });
  tr.getCell(4).numFmt = '#,##0.00';
  tr.getCell(5).numFmt = '0.0%';
  tr.height = 26;
}

function buildPorMesa(wb, { porMesa }) {
  const ws = wb.addWorksheet('Por mesa', {
    properties: { defaultRowHeight: 22, tabColor: { argb: C.blue } },
    views: [{ showGridLines: false }],
  });
  ws.columns = [
    { width: 14 },
    { width: 16 },
    { width: 18 },
    { width: 18 },
    { width: 18 },
  ];

  ws.mergeCells('A1:E1');
  const t = ws.getCell('A1');
  t.value = 'CONSUMO POR MESA';
  t.font = { name: 'Georgia', size: 16, bold: true, color: { argb: C.ink } };
  t.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
  ws.getRow(1).height = 30;

  const headers = ['Mesa', 'Pedidos', 'Facturado (S/)', 'Cobrado (S/)', 'Pendiente (S/)'];
  const hr = ws.getRow(3);
  headers.forEach((h, i) => {
    const cell = hr.getCell(i + 1);
    cell.value = h;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: C.white } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.ink } };
    cell.alignment = { horizontal: i === 0 ? 'left' : 'center', vertical: 'middle', indent: 1 };
    cell.border = B;
  });
  hr.height = 28;

  const sorted = Object.entries(porMesa).sort((a, b) => Number(a[0]) - Number(b[0]));
  let row = 4;
  let totalPed = 0, totalFact = 0, totalCob = 0, totalPend = 0;

  sorted.forEach(([mesa, d], idx) => {
    const pend = d.facturado - d.cobrado;
    totalPed += d.pedidos;
    totalFact += d.facturado;
    totalCob += d.cobrado;
    totalPend += pend;

    const r = ws.getRow(row);
    r.getCell(1).value = `Mesa ${mesa}`;
    r.getCell(2).value = d.pedidos;
    r.getCell(3).value = d.facturado;
    r.getCell(4).value = d.cobrado;
    r.getCell(5).value = pend;

    for (let c = 1; c <= 5; c++) {
      const cell = r.getCell(c);
      cell.border = B;
      cell.font = { name: 'Calibri', size: 10, color: { argb: C.ink } };
      cell.alignment = {
        horizontal: c === 1 ? 'left' : 'right',
        vertical: 'middle',
        indent: 1,
      };
    }
    r.getCell(3).numFmt = '#,##0.00';
    r.getCell(4).numFmt = '#,##0.00';
    r.getCell(5).numFmt = '#,##0.00';
    if (pend > 0) r.getCell(5).font = { name: 'Calibri', size: 10, bold: true, color: { argb: C.red } };

    if (idx % 2 === 1) {
      for (let c = 1; c <= 5; c++) {
        r.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.stoneLighter } };
      }
    }
    r.height = 22;
    row++;
  });

  // Total
  const tr = ws.getRow(row);
  tr.getCell(1).value = 'TOTAL';
  tr.getCell(2).value = totalPed;
  tr.getCell(3).value = totalFact;
  tr.getCell(4).value = totalCob;
  tr.getCell(5).value = totalPend;

  for (let c = 1; c <= 5; c++) {
    const cell = tr.getCell(c);
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: C.ink } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.goldLight } };
    cell.alignment = { horizontal: c === 1 ? 'left' : 'right', vertical: 'middle', indent: 1 };
    cell.border = B;
  }
  tr.getCell(3).numFmt = '#,##0.00';
  tr.getCell(4).numFmt = '#,##0.00';
  tr.getCell(5).numFmt = '#,##0.00';
  tr.height = 26;
}

/* ============ Export ============ */
export async function exportOrdersReport(orders, options = {}) {
  const { tipo = 'cocina', restaurante = 'Restaurante' } = options;
  const list = orders || [];

  if (list.length === 0) {
    alert('No hay pedidos para exportar.');
    return;
  }

  const stats = computeStats(list);
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Sistema QR';
  wb.created = new Date();

  buildResumen(wb, { tipo, restaurante, stats });
  buildLibro(wb, list);
  buildPorPlato(wb, stats);
  buildPorMesa(wb, stats);

  // Descargar
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  a.href = url;
  a.download = `reporte-${tipo}-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}