import { ref, watch } from 'vue';

interface HorizontalDragOptions {
  value: () => number;
  disabled: () => boolean;
  travel: () => number;
  update: (value: number) => void;
  onPull?: (velocity: number) => void;
  onRelease?: (value: number) => void;
}

// Travel in pixels can be negative when moving left increases the value.
export function useHorizontalDrag(options: HorizontalDragOptions) {
  const dragging = ref(false);
  let moved = false;
  let drag:
    | {
        id: number;
        originX: number;
        originY: number;
        value: number;
        travel: number;
        lastX: number;
        lastTime: number;
        target: HTMLElement;
      }
    | undefined;

  function setValue(value: number) {
    const next = Math.round(Math.max(0, Math.min(100, value)));
    options.update(next);
    return next;
  }

  function start(event: PointerEvent) {
    if (options.disabled() || drag || event.button !== 0) return;
    const travel = options.travel();
    if (!travel) return;
    const target = event.currentTarget as HTMLElement;
    moved = false;
    drag = {
      id: event.pointerId,
      originX: event.clientX,
      originY: event.clientY,
      value: options.value(),
      travel,
      lastX: event.clientX,
      lastTime: event.timeStamp,
      target,
    };
    dragging.value = true;
    target.setPointerCapture(event.pointerId);
  }

  function move(event: PointerEvent) {
    if (!drag || drag.id !== event.pointerId) return;
    moved ||= Math.hypot(event.clientX - drag.originX, event.clientY - drag.originY) >= 4;
    if (event.clientX !== drag.lastX) {
      options.onPull?.((event.clientX - drag.lastX) / Math.max(8, event.timeStamp - drag.lastTime));
      drag.lastX = event.clientX;
      drag.lastTime = event.timeStamp;
    }
    return moved ? setValue(drag.value + ((event.clientX - drag.originX) * 100) / drag.travel) : drag.value;
  }

  function clear() {
    const active = drag;
    drag = undefined;
    dragging.value = false;
    if (active?.target.hasPointerCapture(active.id)) active.target.releasePointerCapture(active.id);
  }

  function finish(event: PointerEvent) {
    const value = move(event);
    if (value === undefined) return;
    clear();
    options.onRelease?.(value);
  }

  function cancel(event?: PointerEvent) {
    if (!drag || (event && event.pointerId !== drag.id)) return;
    setValue(drag.value);
    clear();
    options.onPull?.(0);
  }

  watch(options.disabled, (disabled) => {
    if (disabled) cancel();
  });

  // The curtain and sill can overlap visible foliage. A tap still belongs to the plant.
  const isTap = () => !moved;
  return { dragging, start, move, finish, cancel, setValue, isTap };
}
