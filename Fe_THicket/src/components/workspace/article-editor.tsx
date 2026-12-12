'use client';

import { ImageUp, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { splitArticle, type ArticleImage } from '@/lib/article-layout';
import { newsWriteLimit } from '@/lib/news-request';
import { ApiError } from '@/lib/ticketing';
import { acceptedImageTypes, encodeImage, imageFileError } from './image-picker';

type DraftImage = { id: string } | { file: File };
type DraftSection = { key: string; text: string; image?: DraftImage; caption?: string };

const maxImages = 12;

export function articleDraft(body: string, images: ArticleImage[] = []): DraftSection[] {
  return splitArticle(body, images).map(({ text, image }, index) => ({
    key: String(index), text, image, caption: image?.caption,
  }));
}

export async function articlePayload(sections: DraftSection[], fields: object) {
  let body = '';
  const images: { image: DraftImage; offset: number; caption?: string }[] = [];
  for (const section of sections) {
    const text = section.text.trim();
    if (text) body += (body ? '\n\n' : '') + text;
    if (section.image) images.push({ image: section.image, offset: body.length, caption: section.caption?.trim() });
  }
  if (!body) throw new ApiError('Vui lòng nhập nội dung bài viết.', 400);
  if (body.length > 50_000) throw new ApiError('Nội dung bài viết tối đa 50.000 ký tự.', 400);

  const metadata = new TextEncoder().encode(JSON.stringify({ ...fields, body,
    inlineImages: images.map(({ offset, caption }) => ({ offset, caption, id: '00000000-0000-0000-0000-000000000000' })),
  })).length;
  const uploads = images.filter(({ image }) => 'file' in image).length;
  const uploadLimit = Math.floor((newsWriteLimit - 2_000 - metadata) / (uploads || 1));
  const inlineImages = await Promise.all(images.map(async ({ image, offset, caption }) => ({ offset, caption,
    ...('id' in image ? { id: image.id } : { upload: await encodeImage(image.file, 1200, uploadLimit) }),
  })));
  return { body, inlineImages };
}

function InlinePreview({ image, caption }: { image: DraftImage; caption?: string }) {
  const file = 'file' in image ? image.file : undefined;
  const [preview, setPreview] = useState('');
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const source = 'id' in image ? '/api/media/preview/' + image.id : preview;
  return source ? <img src={source} alt={caption || 'Xem trước ảnh trong bài viết'} /> : null;
}

export function ArticleEditor({ sections, setSections, disabled }: {
  sections: DraftSection[]; setSections: Dispatch<SetStateAction<DraftSection[]>>; disabled: boolean;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const nextKey = useRef(0);
  const textareas = useRef(new Map<string, HTMLTextAreaElement>());
  const insertion = useRef<{ key: string; offset: number } | null>(null);
  const [error, setError] = useState('');
  const imageCount = sections.filter(({ image }) => image).length;

  return <fieldset className="ws-field ws-field-wide article-editor" disabled={disabled}>
    <legend>Nội dung bài viết</legend>
    <small>Đặt con trỏ trong đoạn văn, rồi chọn Chèn ảnh để tải ảnh từ thiết bị.</small>
    <input ref={fileInput} type="file" accept={acceptedImageTypes} aria-label="Ảnh trong bài viết" hidden onChange={(event) => {
      const file = event.currentTarget.files?.[0];
      event.currentTarget.value = '';
      const target = insertion.current;
      if (!target || !file) return;
      const validation = imageFileError(file);
      setError(validation);
      if (validation) return;
      const key = 'new-' + nextKey.current++;
      setSections((current) => current.flatMap((section) => section.key !== target.key ? [section] : [
        { key, text: section.text.slice(0, target.offset), image: { file } },
        { ...section, text: section.text.slice(target.offset) },
      ]));
    }} />
    {sections.map((section, index) => <div className="article-editor-section" key={section.key}>
      <label>Đoạn văn {index + 1}
        <textarea ref={(element) => {
          if (element) textareas.current.set(section.key, element);
          else textareas.current.delete(section.key);
        }} value={section.text} rows={4} onChange={(event) => {
          const text = event.currentTarget.value;
          setSections((current) => current.map((part) => part.key === section.key ? { ...part, text } : part));
        }} />
      </label>
      <button type="button" className="ws-button" disabled={imageCount >= maxImages} onClick={() => {
        insertion.current = { key: section.key, offset: textareas.current.get(section.key)?.selectionStart ?? section.text.length };
        fileInput.current?.click();
      }}><ImageUp size={16} />Chèn ảnh</button>
      {section.image && <div className="article-editor-figure">
        <InlinePreview image={section.image} caption={section.caption} />
        <label>Chú thích ảnh (tùy chọn)
          <input value={section.caption ?? ''} maxLength={240} onChange={(event) => {
            const caption = event.currentTarget.value;
            setSections((current) => current.map((part) => part.key === section.key ? { ...part, caption } : part));
          }} />
        </label>
        <button type="button" className="ws-button" onClick={() => setSections((current) => {
          const position = current.findIndex(({ key }) => key === section.key);
          const following = current[position + 1];
          if (position < 0 || !following) return current;
          const text = [current[position].text.trimEnd(), following.text.trimStart()].filter(Boolean).join('\n\n');
          return [...current.slice(0, position), { ...following, text }, ...current.slice(position + 2)];
        })}><Trash2 size={16} />Xóa ảnh</button>
      </div>}
    </div>)}
    {imageCount >= maxImages && <small>Bài viết đã có 12 ảnh trong nội dung.</small>}
    {error && <small className="ws-image-error" role="alert">{error}</small>}
  </fieldset>;
}
