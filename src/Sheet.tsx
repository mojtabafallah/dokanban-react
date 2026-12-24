import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
export function Sheet({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} className="exploreSheet" onClose={close} aria-label={title}>
      <header><strong>{title}</strong><button className="light" onClick={close} aria-label="بستن"><X size={20} /></button></header>
      {children}
    </dialog>
  );
}

