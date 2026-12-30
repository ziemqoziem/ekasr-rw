const PDFDocument = require('pdfkit');

/**
 * PDF laporan tunggakan (A4): jimpitan + iuran wajib per warga, dikelompokkan per RT.
 * Tanpa No HP, karena berkas ini biasa dibagikan.
 */
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const tgl = (s) => `${Number(String(s).slice(8, 10))} ${BULAN[Number(String(s).slice(5, 7)) - 1]} ${String(s).slice(0, 4)}`;
const rp = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
const C = { teks: '#1f2937', redup: '#6b7280', garis: '#d1d5db', head: '#e5e7eb', aksen: '#1d4ed8', merah: '#b91c1c' };

function buatPdfTunggakan(d, ttd, stream) {
  const doc = new PDFDocument({ size: 'A4', margins: { top: 48, bottom: 56, left: 48, right: 48 }, bufferPages: true,
    info: { Title: `Laporan Tunggakan ${d.tanggal}`, Author: ttd.nama_web || 'E-Kas RW' } });
  doc.pipe(stream);
  const X = doc.page.margins.left;
  const W = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const bawah = () => doc.page.height - doc.page.margins.bottom;
  const butuh = (h) => { if (doc.y + h > bawah()) doc.addPage(); };

  const kolom = [
    { t: 'No', w: 28 }, { t: 'Nama', w: 0 }, { t: 'Pola', w: 58 },
    { t: 'Jimpitan', w: 76, a: 'right' }, { t: 'Iuran Wajib', w: 76, a: 'right' }, { t: 'Total', w: 80, a: 'right' }
  ];
  kolom[1].w = W - kolom.reduce((a, c) => a + c.w, 0);
  // Satu baris tabel; judul kolom diulang bila pindah halaman
  function baris(sel, { tebal = false, latar = null } = {}) {
    doc.font(tebal ? 'Helvetica-Bold' : 'Helvetica').fontSize(9);
    const h = Math.max(...sel.map((t, i) => doc.heightOfString(String(t), { width: kolom[i].w - 8 }))) + 6;
    const y = doc.y;
    if (latar) doc.rect(X, y, W, h).fill(latar);
    doc.fillColor(C.teks);
    let x = X;
    sel.forEach((t, i) => { doc.text(String(t), x + 4, y + 3, { width: kolom[i].w - 8, align: kolom[i].a || 'left' }); x += kolom[i].w; });
    doc.moveTo(X, y + h).lineTo(X + W, y + h).strokeColor(C.garis).lineWidth(0.4).stroke();
    doc.y = y + h;
  }
  const kepala = () => baris(kolom.map((c) => c.t), { tebal: true, latar: C.head });
  const nilai = (n) => (n ? rp(n) : '-');

  /* ---------- Kop ---------- */
  doc.font('Helvetica-Bold').fontSize(15).fillColor(C.teks).text(ttd.nama_web || 'E-Kas RW', X, 48, { width: W, align: 'center' });
  if (ttd.subjudul) doc.font('Helvetica').fontSize(9).fillColor(C.redup).text(ttd.subjudul, { width: W, align: 'center' });
  doc.moveDown(0.4);
  doc.moveTo(X, doc.y).lineTo(X + W, doc.y).strokeColor(C.teks).lineWidth(1.2).stroke();
  doc.moveDown(0.6);
  doc.font('Helvetica-Bold').fontSize(13).fillColor(C.teks).text('LAPORAN TUNGGAKAN', { width: W, align: 'center' });
  doc.font('Helvetica').fontSize(9).fillColor(C.redup).text(`Posisi per ${tgl(d.tanggal)}${d.filter ? ` · ${d.filter}` : ''}`, { width: W, align: 'center' });
  doc.moveDown(0.8);

  /* ---------- Ringkasan ---------- */
  const s = d.ringkasan;
  doc.font('Helvetica-Bold').fontSize(10).fillColor(C.teks).text(
    `${s.warga_menunggak} warga menunggak, total ${rp(s.total)}`, X, doc.y, { width: W });
  doc.font('Helvetica').fontSize(9).text(`Jimpitan ${rp(s.total_jimpitan)} · Iuran wajib ${rp(s.total_iuran)}`, { width: W });

  /* ---------- Tabel per RT ---------- */
  if (!d.baris.length) {
    doc.moveDown(1);
    doc.fillColor(C.redup).text('Tidak ada tunggakan.', { width: W });
  }
  const perRt = new Map();
  for (const x of d.baris) { if (!perRt.has(x.rt)) perRt.set(x.rt, []); perRt.get(x.rt).push(x); }
  const jml = (list, k) => list.reduce((a, x) => a + x[k], 0);
  for (const rt of [...perRt.keys()].sort()) {
    const list = perRt.get(rt);
    butuh(80);
    doc.moveDown(0.8);
    doc.font('Helvetica-Bold').fontSize(11).fillColor(C.aksen).text(`RT ${rt} (${list.length} warga)`, X, doc.y, { width: W });
    doc.moveDown(0.3);
    kepala();
    list.forEach((x, i) => {
      if (doc.y + 30 > bawah()) { doc.addPage(); kepala(); }
      baris([i + 1, x.nama, x.jenis, nilai(x.kurang), nilai(x.iuran_kurang), rp(x.total)]);
    });
    if (doc.y + 30 > bawah()) { doc.addPage(); kepala(); }
    baris(['', `Jumlah RT ${rt}`, '', rp(jml(list, 'kurang')), rp(jml(list, 'iuran_kurang')), rp(jml(list, 'total'))], { tebal: true });
  }
  if (perRt.size > 1) {
    butuh(30);
    doc.moveDown(0.6);
    baris(['', 'TOTAL SEMUA RT', '', rp(s.total_jimpitan), rp(s.total_iuran), rp(s.total)], { tebal: true, latar: C.head });
  }
  doc.moveDown(0.4);
  doc.font('Helvetica-Oblique').fontSize(8).fillColor(C.redup).text(
    'Dihitung sampai tanggal di atas, termasuk kumpulan iuran wajib yang sedang berjalan. Bila ada ketidaksesuaian, hubungi petugas RT.', X, doc.y, { width: W });

  /* ---------- Tanda tangan ---------- */
  butuh(130);
  doc.moveDown(1.5);
  const y = doc.y;
  const kol = W / 2;
  doc.font('Helvetica').fontSize(10).fillColor(C.teks);
  doc.text('Ketua RW', X, y, { width: kol, align: 'center' });
  doc.text('Bendahara', X + kol, y, { width: kol, align: 'center' });
  doc.font('Helvetica-Bold');
  doc.text(ttd.ketua_rw || '........................', X, y + 70, { width: kol, align: 'center' });
  doc.text(ttd.nama_bendahara || '........................', X + kol, y + 70, { width: kol, align: 'center' });

  /* ---------- Nomor halaman ---------- */
  const hal = doc.bufferedPageRange();
  for (let i = 0; i < hal.count; i++) {
    doc.switchToPage(hal.start + i);
    doc.font('Helvetica').fontSize(8).fillColor(C.redup);
    doc.page.margins.bottom = 0; // agar teks footer tidak memicu halaman baru
    doc.text(`Dicetak ${tgl(d.tanggal)} · ${ttd.nama_web || ''} · Halaman ${i + 1} dari ${hal.count}`, X, doc.page.height - 36, { width: W, align: 'center', lineBreak: false });
  }
  doc.end();
}

module.exports = { buatPdfTunggakan };
