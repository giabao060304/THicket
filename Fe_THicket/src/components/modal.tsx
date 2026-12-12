'use client';

import { X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';

export function Modal({ title, subtitle, headerGraphic, onClose, children, wide = false, active = true, className = '' }:
  { title: string; subtitle?: string; headerGraphic?: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean; active?: boolean; className?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    if (!element || !active) return;
    element.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { element.close(); document.body.style.overflow = previous; };
  }, [active]);
  return <dialog ref={dialog} className={'dialog ' + (wide ? 'dialog-wide ' : '') + className} aria-labelledby={titleId}
    onCancel={(event) => { event.preventDefault(); onClose(); }}
    onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="dialog-inner">
      <header className="dialog-header"><div className="dialog-heading">
        {headerGraphic}<h2 id={titleId}>{title}</h2>{subtitle && <p>{subtitle}</p>}
      </div>
        <button className="dialog-close" onClick={onClose} aria-label="Đóng"><X size={21} /></button>
      </header>
      {children}
    </div>
  </dialog>;
}
