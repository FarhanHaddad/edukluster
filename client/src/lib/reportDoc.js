import { SCHOOL_IDENTITY, REPORT_FILENAME, REPORT_TITLE, REPORT_META } from '../constants/report.js';
import { KMEANS_PALETTE } from '../constants/kmeans.js';

const PAGE_MARGINS = [28, 26, 28, 32];
const CONTENT_W = 595.28 - PAGE_MARGINS[0] - PAGE_MARGINS[2];

const MONTH_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export function formatReportTimestamp(value) {
  if (!value) return '—';
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  const day = String(d.getDate()).padStart(2, '0');
  const mon = MONTH_ID[d.getMonth()];
  const year = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${day} ${mon} ${year}, ${hh}:${mm}`;
}

export function formatReportMeta({ kmeans, admin, completedAt }) {
  const totalIterations = kmeans?.totalIterations ?? kmeans?.iterations?.length ?? '—';
  const adminName = admin?.username || 'Admin SMA Widuri';
  return `Run: ${formatReportTimestamp(completedAt)} • dicetak oleh ${adminName} • K=${REPORT_META.k} • ${totalIterations} iterasi`;
}

function getClusterStyleColor(clusterLabel) {
  const num = Number(String(clusterLabel ?? '').replace(/[^0-9]/g, ''));
  if (!Number.isFinite(num) || num < 1) return '#18181B';
  return KMEANS_PALETTE[(num - 1) % KMEANS_PALETTE.length];
}

function formatDistanceValue(distance) {
  if (distance === null || distance === undefined || distance === '') return null;
  if (typeof distance === 'string') return distance;
  if (typeof distance === 'number' && Number.isFinite(distance)) return distance.toFixed(4);
  return String(distance);
}

/**
 * Gabungkan hasil K-Means (distance, clusterIndex, kelas) dan Profiling
 * (cluster, jurusanPrioritas, bobotPrioritas, jurusanAlternatif, bobotAlternatif)
 * berdasarkan siswaId (jika ada) atau nis, lalu kelompokkan per kelas (XII-1..XII-4)
 * dan urutkan nama A-Z di dalam kelas.
 */
export function buildMergedReportGroups({ kmeans, profiling }) {
  const kmeansRows = kmeans?.assignments ?? kmeans?.students ?? [];
  const profRows = profiling?.recommendations ?? [];

  if (!kmeansRows.length || !profRows.length) {
    throw new Error('Data hasil K-Means atau rekomendasi profiling tidak tersedia.');
  }

  const profBySiswaId = new Map();
  const profByNis = new Map();
  for (const rec of profRows) {
    if (rec?.siswaId !== undefined && rec?.siswaId !== null) {
      profBySiswaId.set(String(rec.siswaId), rec);
    }
    if (rec?.nis !== undefined && rec?.nis !== null) {
      profByNis.set(String(rec.nis), rec);
    }
  }

  const merged = kmeansRows.map((km) => {
    const rec =
      (km?.siswaId !== undefined && km?.siswaId !== null
        ? profBySiswaId.get(String(km.siswaId))
        : null) ??
      profByNis.get(String(km?.nis ?? ''));

    const nis = rec?.nis ?? km?.nis ?? null;
    const nama = rec?.nama ?? km?.nama ?? null;
    const kelas = rec?.kelas ?? km?.kelas ?? null;
    const cluster =
      rec?.cluster ??
      (km?.clusterIndex !== undefined && km?.clusterIndex !== null
        ? `C${Number(km.clusterIndex) + 1}`
        : null);
    const distance = formatDistanceValue(km?.distance);

    if (!nis || !nama || !kelas || !cluster || distance === null || !rec) {
      throw new Error(
        `Payload API tidak lengkap untuk siswa NIS ${nis ?? '—'} (kelas/distance/cluster/rekomendasi).`
      );
    }

    if (
      !rec.jurusanPrioritas ||
      rec.bobotPrioritas === undefined ||
      rec.bobotPrioritas === null ||
      !rec.jurusanAlternatif ||
      rec.bobotAlternatif === undefined ||
      rec.bobotAlternatif === null
    ) {
      throw new Error(`Data rekomendasi tidak lengkap untuk siswa NIS ${nis}.`);
    }

    return {
      nis: String(nis),
      nama: String(nama),
      kelas: String(kelas),
      cluster: String(cluster),
      distance,
      jurusanPrioritas: String(rec.jurusanPrioritas),
      bobotPrioritas: rec.bobotPrioritas,
      jurusanAlternatif: String(rec.jurusanAlternatif),
      bobotAlternatif: rec.bobotAlternatif,
    };
  });

  const groupMap = new Map();
  for (const row of merged) {
    if (!groupMap.has(row.kelas)) {
      groupMap.set(row.kelas, []);
    }
    groupMap.get(row.kelas).push(row);
  }

  const preferredOrder = REPORT_META.classOrder;
  const sortedClassNames = [...groupMap.keys()].sort((a, b) => {
    const ia = preferredOrder.indexOf(a);
    const ib = preferredOrder.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b, 'id');
  });

  if (sortedClassNames.length !== REPORT_META.expectedClassCount) {
    throw new Error(
      `Jumlah kelas pada periode aktif adalah ${sortedClassNames.length} (seharusnya ${REPORT_META.expectedClassCount} kelas).`
    );
  }

  return sortedClassNames.map((kelas) => {
    const rows = groupMap
      .get(kelas)
      .slice()
      .sort((a, b) => {
        const nameCmp = a.nama.localeCompare(b.nama, 'id', { sensitivity: 'base' });
        if (nameCmp !== 0) return nameCmp;
        return a.nis.localeCompare(b.nis, undefined, { numeric: true });
      });

    return {
      kelas,
      rows,
    };
  });
}

// pdfmake mutates layout nodes in place, including the letterhead canvas coordinates.
// Copy the report's plain objects and arrays, retaining footer and table layout callbacks.
export function cloneReportDocForRender(value) {
  if (Array.isArray(value)) return value.map(cloneReportDocForRender);
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, child]) => [key, cloneReportDocForRender(child)]),
  );
}

function buildKopLetterhead() {
  const kopRow = {
    columns: [
      { image: 'widuri', width: 60 },
      {
        width: '*',
        stack: [
          { text: SCHOOL_IDENTITY.yayasan, style: 'kopYayasan' },
          { text: SCHOOL_IDENTITY.sekolah, style: 'kopSekolah' },
          { text: SCHOOL_IDENTITY.akreditasi, style: 'kopAkreditasi' },
          { text: SCHOOL_IDENTITY.alamat, style: 'kopAddress' },
          { text: SCHOOL_IDENTITY.kontak, style: 'kopAddress' },
        ],
      },
      { image: 'yayasan', width: 60 },
    ],
    columnGap: 4,
  };

  const doubleRule = {
    canvas: [
      { type: 'line', x1: 0, y1: 6, x2: CONTENT_W, y2: 6, lineWidth: 2.4 },
      { type: 'line', x1: 0, y1: 9.5, x2: CONTENT_W, y2: 9.5, lineWidth: 0.9 },
    ],
    margin: [0, 6, 0, 14],
  };

  return [kopRow, doubleRule];
}

function buildClassTable(group) {
  const tint = REPORT_META.classRowTints[group.kelas]?.fill ?? '#FFFFFF';

  const headerRow = [
    { text: 'NIS', style: 'th', alignment: 'left' },
    { text: 'NAMA SISWA', style: 'th', alignment: 'left' },
    { text: 'CLUSTER', style: 'th', alignment: 'center' },
    { text: 'DISTANCE', style: 'th', alignment: 'right' },
    { text: 'REK. PRIORITAS', style: 'th', alignment: 'left' },
    { text: 'BOBOT', style: 'th', alignment: 'right' },
    { text: 'REK. ALTERNATIF', style: 'th', alignment: 'left' },
    { text: 'BOBOT', style: 'th', alignment: 'right' },
  ];

  const dataRows = group.rows.map((row) => [
    { text: row.nis, style: 'tdCenterMono', alignment: 'left', fillColor: tint },
    { text: row.nama, style: 'tdName', alignment: 'left', fillColor: tint },
    {
      text: row.cluster,
      style: 'tdCluster',
      color: getClusterStyleColor(row.cluster),
      alignment: 'center',
      fillColor: tint,
    },
    { text: row.distance, style: 'tdMono', alignment: 'right', fillColor: tint },
    { text: row.jurusanPrioritas, style: 'td', alignment: 'left', fillColor: tint },
    { text: String(row.bobotPrioritas), style: 'tdMono', alignment: 'right', fillColor: tint },
    { text: row.jurusanAlternatif, style: 'td', alignment: 'left', fillColor: tint },
    { text: String(row.bobotAlternatif), style: 'tdMono', alignment: 'right', fillColor: tint },
  ]);

  return {
    table: {
      headerRows: 1,
      dontBreakRows: true,
      widths: [28, '*', 34, 42, 82, 28, 82, 28],
      body: [headerRow, ...dataRows],
    },
    layout: {
      hLineWidth: (i, node) => (i === 0 || i === 1 || i === node.table.body.length ? 0.8 : 0.4),
      vLineWidth: () => 0.4,
      hLineColor: (i) => (i <= 1 ? '#D4D4D8' : '#E4E4E7'),
      vLineColor: () => '#E4E4E7',
      paddingLeft: () => 4,
      paddingRight: () => 4,
      paddingTop: () => 3,
      paddingBottom: () => 3,
    },
  };
}

/**
 * Builder murni docDefinition pdfmake — 4 halaman (satu per kelas XII-1..XII-4),
 * kop resmi SCHOOL_IDENTITY + garis ganda di setiap halaman, tabel gabungan 8 kolom,
 * footer konsisten, TANPA blok tanda tangan/stempel.
 */
export function buildReportDoc({
  groups,
  kmeans,
  admin,
  periodeLabel,
  logos,
  completedAt = null,
  printedAt = new Date(),
}) {
  const adminName = admin?.username || 'Admin SMA Widuri';
  const printTimestamp = formatReportTimestamp(printedAt);
  const periodeText = periodeLabel || '—';
  const metaLine = formatReportMeta({ kmeans, admin, completedAt });

  const content = [];

  groups.forEach((group, index) => {
    const pageItems = [
      ...buildKopLetterhead(),
      {
        text: REPORT_TITLE,
        style: 'reportTitle',
        alignment: 'center',
        margin: [0, 0, 0, 2],
      },
      {
        text: `Periode ${periodeText} — Kelas ${group.kelas} (${group.rows.length} siswa)`,
        style: 'reportSub',
        alignment: 'center',
        margin: [0, 0, 0, 2],
      },
      {
        text: metaLine,
        style: 'reportMeta',
        alignment: 'center',
        margin: [0, 0, 0, 8],
      },
      buildClassTable(group),
    ];

    if (index > 0) {
      pageItems[0] = { ...pageItems[0], pageBreak: 'before' };
    }

    content.push(...pageItems);
  });

  return {
    pageSize: 'A4',
    pageOrientation: 'portrait',
    // PDF viewers can use this title instead of the random blob URL for Save as PDF.
    info: { title: REPORT_FILENAME(periodeLabel).replace(/\.pdf$/i, '') },
    displayTitle: true,
    pageMargins: PAGE_MARGINS,
    images: { widuri: logos.widuri, yayasan: logos.yayasan },
    defaultStyle: {
      font: 'Roboto',
      fontSize: 8,
      color: '#18181B',
    },
    styles: {
      kopYayasan: { alignment: 'center', fontSize: 12, bold: true },
      kopSekolah: { alignment: 'center', fontSize: 14, bold: true },
      kopAkreditasi: { alignment: 'center', fontSize: 10, bold: true },
      kopAddress: { alignment: 'center', fontSize: 9 },
      reportTitle: { fontSize: 9.5, bold: true, color: '#18181B' },
      reportSub: { fontSize: 8.5, bold: true, color: '#3F3F46' },
      reportMeta: { fontSize: 7.5, color: '#52525B' },
      th: {
        fontSize: 7,
        bold: true,
        color: '#52525B',
        fillColor: '#F4F4F5',
      },
      td: { fontSize: 7.5, color: '#18181B' },
      tdName: { fontSize: 7.5, bold: true, color: '#18181B' },
      tdCenterMono: { fontSize: 7.5, color: '#18181B' },
      tdMono: { fontSize: 7.5, color: '#18181B' },
      tdCluster: { fontSize: 7.5, bold: true },
      footerText: { fontSize: 7, color: '#71717A' },
    },
    footer: (currentPage, pageCount) => ({
      margin: [PAGE_MARGINS[0], 8, PAGE_MARGINS[2], 0],
      columns: [
        {
          text: `Halaman ${currentPage} dari ${pageCount} • Dibuat oleh EduCluster • ${printTimestamp} • dicetak oleh ${adminName}`,
          style: 'footerText',
          alignment: 'left',
        },
      ],
    }),
    content,
  };
}
