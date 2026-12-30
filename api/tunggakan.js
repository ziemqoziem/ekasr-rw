const db = require('./db');
const { route, oneOf, scopeRt, RT_LIST, JENIS_LIST, butuh } = require('./_lib/http');
const { bangunKonteks, hitungSaldo } = require('./_lib/util');
const { bangunKonteksIuran, hitungIuran } = require('./_lib/iuran');
const { pengaturanLaporan } = require('./_lib/laporan');
const { buatPdfTunggakan } = require('./_lib/tunggakan-pdf');
const P = require('./_lib/periode');

/**
 * Tunggakan = kekurangan nyata SAMPAI HARI INI (pola setor diabaikan), sama dengan riwayat warga dan cek status publik.
 * Sudah memperhitungkan seluruh setoran dan titipan. Pembayaran menutup tunggakan lama lebih dulu.
 * Per warga: jimpitan (kurang) + iuran wajib (termasuk kumpulan yang sedang berjalan) = total.
 *   GET ?format=pdf  laporan PDF dengan filter yang sama
 */
module.exports = route({
  GET: {
    auth: butuh('jimpitan.lihat'),
    fn: async (req, res, user) => {
      const q = req.query || {};
      const rt = scopeRt(user, q.rt ? oneOf(String(q.rt), 'RT', RT_LIST) : null);
      const jenis = q.jenis ? oneOf(String(q.jenis), 'Jenis', JENIS_LIST) : null;
      const semua = q.semua === '1';

      const where = ['aktif = 1'];
      const params = [];
      if (rt) { where.push('rt = ?'); params.push(rt); }
      if (jenis) { where.push('jenis = ?'); params.push(jenis); }
      if (q.q) { where.push('nama LIKE ?'); params.push(`%${String(q.q).slice(0, 60).replace(/[%_]/g, '')}%`); }
      const wr = await db.query(
        `SELECT id, nama, rt, jenis, no_hp, mulai_iuran, berhenti_pada, ikut_jimpitan, jimpitan_berhenti, ikut_iuran, iuran_berhenti FROM warga WHERE ${where.join(' AND ')} ORDER BY rt, id`,
        params
      );

      const ctx = await bangunKonteks();
      const saldo = hitungSaldo(wr.rows, ctx);
      const ctxI = await bangunKonteksIuran();
      const iuran = ctxI.aktif ? hitungIuran(wr.rows, ctxI) : new Map();
      const out = [];
      const ringkas = { warga_menunggak: 0, total_jimpitan: 0, total_lama: 0, total_iuran: 0, total: 0, titipan: 0, warga_titipan: 0 };
      for (const w of wr.rows) {
        const s = saldo.get(w.id);
        const h = iuran.get(w.id);
        if (s.lebih > 0) { ringkas.titipan += s.lebih; ringkas.warga_titipan += 1; }
        const kurang = s.tagihan_berjalan;
        const iuranKurang = h ? h.tagihan_berjalan : 0;
        const total = kurang + iuranKurang;
        if (!semua && total === 0) continue;
        if (total > 0) {
          ringkas.warga_menunggak += 1;
          ringkas.total_jimpitan += kurang;
          ringkas.total_lama += s.lama_sisa;
          ringkas.total_iuran += iuranKurang;
          ringkas.total += total;
        }
        out.push({
          id: w.id, nama: w.nama, rt: w.rt, jenis: w.jenis, no_hp: w.no_hp,
          kurang, hari_kurang: ctx.tarifNow > 0 ? Math.ceil(kurang / ctx.tarifNow) : 0, lama_sisa: s.lama_sisa,
          iuran_kurang: iuranKurang, iuran_kumpulan: h && iuranKurang ? h.periode.filter((x) => x.status !== 'lunas').length : 0,
          total, lebih: s.lebih, lunas_sampai: s.lunas_sampai
        });
      }
      out.sort((a, b) => b.total - a.total);

      if (q.format === 'pdf') {
        const tanggal = P.todayWIB();
        const filter = [rt ? `RT ${rt}` : '', jenis ? `pola ${jenis}` : '', q.q ? `nama "${String(q.q).slice(0, 60)}"` : ''].filter(Boolean).join(', ');
        const ttd = await pengaturanLaporan();
        res.status(200);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="laporan-tunggakan-${tanggal}.pdf"`);
        await new Promise((resolve, reject) => {
          res.on('finish', resolve);
          res.on('error', reject);
          buatPdfTunggakan({ tanggal, filter, ringkasan: ringkas, baris: out.filter((x) => x.total > 0) }, ttd, res);
        });
        return;
      }
      return { mulai_hitung: ctx.mulaiHitung, tarif_harian: ctx.tarifNow, ringkasan: ringkas, tunggakan: out };
    }
  }
});
