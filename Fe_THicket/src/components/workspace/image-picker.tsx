'use client';

import { ImageUp } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { ApiError } from '@/lib/ticketing';

const imageTypes = ['image/png', 'image/jpeg', 'image/webp'];
const maxFileSize = 5 * 1024 * 1024;
const maxUploadLength = 320_023;
export const acceptedImageTypes = imageTypes.join(',');

export function imageFileError(file: File) {
  if (!imageTypes.includes(file.type) && (file.type || !/\.(?:png|jpe?g|webp)$/i.test(file.name))) {
    return 'Hãy chọn ảnh PNG, JPG hoặc WebP.';
  }
  if (!file.size || file.size > maxFileSize) return 'Hãy chọn ảnh có dung lượng từ 1 byte đến 5 MB.';
  return '';
}

export type ImageSelection = File | null | undefined;

export async function encodeImage(file: File, maxSide = 512, uploadLimit = maxUploadLength): Promise<string> {
  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(file); }
  catch { throw new ApiError('Không đọc được ảnh. Hãy chọn một ảnh PNG, JPG hoặc WebP khác.', 400); }

  try {
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const context = canvas.getContext('2d');
    if (!context) throw new ApiError('Trình duyệt không thể xử lý ảnh.', 400);

    for (const ratio of [1, 0.8, 0.6, 0.45]) {
      canvas.width = Math.max(1, Math.round(bitmap.width * scale * ratio));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale * ratio));
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.9, 0.78, 0.64]) {
        const data = canvas.toDataURL('image/webp', quality);
        if (data.length <= Math.min(uploadLimit, maxUploadLength)) return data;
        if (!data.startsWith('data:image/webp')) break;
      }
    }
    throw new ApiError('Ảnh sau khi xử lý vẫn quá lớn. Hãy chọn ảnh nhỏ hơn.', 400);
  } finally {
    bitmap.close();
  }
}

export function ImagePicker({ label, selection, existing, disabled, onChange }: {
  label: string; selection: ImageSelection; existing: string | null; disabled: boolean;
  onChange: (selection: ImageSelection) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const helpId = useId();
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!selection) { setPreview(''); return; }
    const url = URL.createObjectURL(selection);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [selection]);

  const source = selection === undefined ? existing : selection ? preview : null;
  return <div className="ws-field ws-field-wide">
    <span>{label} <small>· Tùy chọn</small></span>
    <div className="ws-image-picker">
      <div className="ws-image-preview">{source ? <img src={source} alt={'Xem trước ' + label.toLowerCase()} /> : <ImageUp size={24} />}</div>
      <div className="ws-image-controls">
        <input ref={input} type="file" accept={acceptedImageTypes} aria-label={label} hidden disabled={disabled}
          onChange={(event) => {
            const selected = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (!selected) return;
            const validation = imageFileError(selected);
            setError(validation);
            if (!validation) onChange(selected);
          }} />
        <div className="ws-actions">
          <button className="ws-button" type="button" disabled={disabled} aria-describedby={helpId} onClick={() => input.current?.click()}>
            <ImageUp size={16} />{source ? 'Đổi ảnh' : 'Chọn ảnh từ thiết bị'}
          </button>
          {selection !== undefined && <button type="button" className="ws-button" disabled={disabled}
            onClick={() => { setError(''); onChange(undefined); }}>{selection ? 'Bỏ ảnh vừa chọn' : 'Khôi phục ảnh'}</button>}
          {selection === undefined && existing && <button type="button" className="ws-button" disabled={disabled}
            onClick={() => { setError(''); onChange(null); }}>Xóa ảnh</button>}
        </div>
        {selection && <small className="ws-image-filename">{selection.name}</small>}
        <small id={helpId}>PNG, JPG hoặc WebP, tối đa 5 MB.</small>
      </div>
    </div>
    {error && <small className="ws-image-error" role="alert">{error}</small>}
  </div>;
}
