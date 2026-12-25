import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrisGraphicProps {
  value: string;
  size?: number;
}

export function QrisGraphic({ value, size = 216 }: QrisGraphicProps) {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setFailed(false);
    if (!value.trim()) {
      setDataUrl('');
      return;
    }
    QRCode.toDataURL(value, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: Math.max(256, size * 2),
      color: {
        dark: '#111111',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) {
          setDataUrl('');
          setFailed(true);
        }
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  return (
    <div className="inline-flex flex-col items-center gap-2 p-4 bg-white border border-[#e5e5e5] rounded-lg">
      {dataUrl ? (
        <img
          src={dataUrl}
          width={size}
          height={size}
          decoding="async"
          alt="Kode QRIS untuk pembayaran pesanan"
          className="block rounded-lg"
        />
      ) : (
        <div
          style={{ width: size, height: size }}
          role="status"
          className="flex items-center justify-center rounded-lg bg-[#fafafa] text-xs text-[#6b6b6b] text-center px-3"
        >
          {failed ? 'Kode QR tidak dapat ditampilkan.' : 'Memuat QRIS…'}
        </div>
      )}
      <span className="text-[11px] font-medium text-[#525252] tracking-[0.04em]">
        QRIS · Diginala
      </span>
    </div>
  );
}
