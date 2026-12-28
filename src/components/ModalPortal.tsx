import { ReactNode, useEffect } from 'react';
import { createPortal } from 'react-dom';

interface ModalPortalProps {
  children: ReactNode;
  onClose?: () => void;
}

/**
 * Renders modals & lightboxes directly into document.body so they are never
 * clipped or trapped by ancestor CSS `backdrop-filter` / `transform` stacking
 * contexts (such as `.glass-window` or `.animate-panel-enter`).
 */
export function ModalPortal({ children, onClose }: ModalPortalProps) {
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onClose) {
        onClose();
      }
    };

    if (onClose) {
      window.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.body.style.overflow = prevOverflow;
      if (onClose) {
        window.removeEventListener('keydown', handleKeyDown);
      }
    };
  }, [onClose]);

  if (typeof document === 'undefined') return null;
  return createPortal(children, document.body);
}
