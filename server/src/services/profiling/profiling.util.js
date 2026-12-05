// Util pembulatan HALF_UP presisi-eksak (Tiket BE-PROF-1) — murni, tanpa dependensi eksternal.
// Konvensi sama dengan roundRegime() pada kmeans.engine.js (R-KM-36): epsilon Number.EPSILON
// mengoreksi representasi biner float (mis. 76.33335 * 10^4 -> 763333.4999...) agar batas
// setengah naik tetap naik. Pembulatan HANYA di titik yang ditentukan dokumen (G6):
// mean mapel 4 desimal, bobot 0 desimal — DILARANG pembulatan di tengah akumulasi.

'use strict';

/**
 * Bulat HALF_UP ke `decimals` desimal.
 * @param {number} value nilai masuk (wajib finite).
 * @param {number} decimals jumlah desimal target.
 * @returns {number} hasil bulat sebagai float64 terdekat dari nilai desimal eksak.
 */
function roundHalfUp(value, decimals) {
  if (!Number.isFinite(value)) {
    throw new RangeError(`roundHalfUp: nilai bukan angka finite: ${value}`);
  }
  const factor = 10 ** decimals;
  const scaled = value * factor;
  return Math.round(scaled + Number.EPSILON * Math.abs(scaled)) / factor;
}

module.exports = { roundHalfUp };
