import pdfMakeModule from 'pdfmake/build/pdfmake';
import pdfFontsModule from 'pdfmake/build/vfs_fonts';

let pdfMakeReady = null;

function getPdfMake() {
  if (pdfMakeReady) return pdfMakeReady;

  const instance = pdfMakeModule?.createPdf
    ? pdfMakeModule
    : pdfMakeModule?.default ?? pdfMakeModule;
  const rawFonts = pdfFontsModule?.default ?? pdfFontsModule;
  const vfs = rawFonts?.vfs ?? rawFonts?.pdfMake?.vfs ?? rawFonts;

  if (!instance || typeof instance.createPdf !== 'function') {
    throw new Error('Library pdfmake gagal diinisialisasi.');
  }

  if (vfs && typeof vfs === 'object') {
    if (typeof instance.addVirtualFileSystem === 'function') {
      instance.addVirtualFileSystem(vfs);
    } else {
      instance.vfs = vfs;
    }
  }

  pdfMakeReady = instance;
  return instance;
}

export async function logoToBase64(logoUrl) {
  const response = await fetch(logoUrl);
  if (!response.ok) {
    throw new Error(`Gagal memuat emblem logo sekolah (${response.status}).`);
  }
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:')) {
        resolve(reader.result);
      } else {
        reject(new Error('Hasil konversi logo ke base64 tidak valid.'));
      }
    };
    reader.onerror = () => reject(new Error('Gagal membaca data base64 logo.'));
    reader.readAsDataURL(blob);
  });
}

// SATU doc-model -> TIGA keluaran (anti-divergensi): getBlob, download, cetak.
export async function getBlob(docDefinition) {
  const pdfMake = getPdfMake();
  const doc = pdfMake.createPdf(docDefinition);
  if (typeof doc.getBlob === 'function') {
    const maybePromise = doc.getBlob();
    if (maybePromise && typeof maybePromise.then === 'function') {
      return maybePromise;
    }
  }
  return new Promise((resolve, reject) => {
    try {
      doc.getBlob((blob) => resolve(blob));
    } catch (err) {
      reject(err);
    }
  });
}

export async function download(docDefinition, filename) {
  const pdfMake = getPdfMake();
  const doc = pdfMake.createPdf(docDefinition);
  const result = doc.download(filename);
  if (result && typeof result.then === 'function') {
    await result;
  }
}

export async function cetak(docDefinition, iframeRef = null) {
  const pdfMake = getPdfMake();
  const win = typeof window !== 'undefined' ? window.open('', '_blank') : null;

  if (win) {
    const doc = pdfMake.createPdf(docDefinition);
    const result = doc.print(win);
    if (result && typeof result.then === 'function') {
      await result;
    }
    return;
  }

  // Fallback jika pop-up diblokir browser: cetak lewat contentWindow iframe pratinjau.
  if (iframeRef?.current?.contentWindow) {
    iframeRef.current.contentWindow.focus();
    iframeRef.current.contentWindow.print();
    return;
  }

  const doc = pdfMake.createPdf(docDefinition);
  const result = doc.print();
  if (result && typeof result.then === 'function') {
    await result;
  }
}
