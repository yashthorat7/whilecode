import { useState, useEffect, useRef } from 'react';

export default function ResizeHandle({
  orientation = 'vertical',
  onResize,
  onDoubleClick,
  onDragStart,
  onDragEnd,
  className = '',
  isMobileResize,
}) {
  const [isDragging, setIsDragging] = useState(false);
  const lastPos = useRef(0);
  const activePointerId = useRef(null);
  const targetRef = useRef(null);
  const onResizeRef = useRef(onResize);
  const onDragStartRef = useRef(onDragStart);
  const onDragEndRef = useRef(onDragEnd);

  useEffect(() => {
    onResizeRef.current = onResize;
  }, [onResize]);

  useEffect(() => {
    onDragStartRef.current = onDragStart;
  }, [onDragStart]);

  useEffect(() => {
    onDragEndRef.current = onDragEnd;
  }, [onDragEnd]);

  useEffect(() => {
    if (!isDragging) return;

    const getPos = e => (orientation === 'vertical' ? e.clientX : e.clientY);

    const endDrag = () => {
      if (targetRef.current && activePointerId.current !== null) {
        try {
          if (targetRef.current.hasPointerCapture(activePointerId.current)) {
            targetRef.current.releasePointerCapture(activePointerId.current);
          }
        } catch {
          // ignore if capture already released
        }
      }
      activePointerId.current = null;
      setIsDragging(false);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      onDragEndRef.current?.();
    };

    const onMove = e => {
      if (activePointerId.current !== null && e.pointerId !== activePointerId.current) return;
      if (e.pointerType === 'mouse' && e.buttons === 0) {
        endDrag();
        return;
      }
      const pos = getPos(e);
      const movement = pos - lastPos.current;
      lastPos.current = pos;
      if (movement !== 0) {
        onResizeRef.current?.(movement, pos);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    window.addEventListener('blur', endDrag);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
      window.removeEventListener('blur', endDrag);
    };
  }, [isDragging, orientation]);

  const handlePointerDown = e => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    const pos = orientation === 'vertical' ? e.clientX : e.clientY;
    lastPos.current = pos;
    activePointerId.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setIsDragging(true);
    document.body.style.cursor = orientation === 'vertical' ? 'ew-resize' : 'ns-resize';
    document.body.style.userSelect = 'none';
    onDragStartRef.current?.();
  };

  return (
    <div
      ref={targetRef}
      onPointerDown={handlePointerDown}
      onDoubleClick={onDoubleClick}
      className={`${orientation === 'vertical' ? 'resize-handle-v' : 'resize-handle-h'} group/handle relative z-50 shrink-0 touch-none bg-transparent ${className}`}
    >
      {isMobileResize && (
        <div
          className={`absolute z-10 ${orientation === 'vertical' ? 'inset-y-0 -right-1 -left-1' : 'inset-x-0 -top-1 -bottom-1'}`}
        />
      )}
    </div>
  );
}
