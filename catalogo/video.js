// La rueda y el arrastre recorren solo el video donde empezó el gesto.
export function activarRecorrido(video, reduced, position, seek) {
  video.addEventListener(
    "wheel",
    (event) => {
      if (
        reduced.matches ||
        event.ctrlKey ||
        Math.abs(event.deltaY) <= Math.abs(event.deltaX) ||
        !video.duration
      )
        return;
      const at = position();
      if ((at <= 0.005 && event.deltaY < 0) || (at >= 0.98 && event.deltaY > 0)) return;
      event.preventDefault();
      seek(
        at + (event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1)) / 310,
      );
    },
    { passive: false },
  );
  let touch;
  video.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "touch" || !event.isPrimary || reduced.matches || !video.duration) return;
    const bounds = video.getBoundingClientRect();
    if (video.controls && event.clientY > bounds.bottom - 48) return;
    touch = { id: event.pointerId, y: event.clientY, value: position() };
    video.setPointerCapture(event.pointerId);
  });
  video.addEventListener("pointermove", (event) => {
    if (event.pointerId !== touch?.id) return;
    const distance = touch.y - event.clientY;
    if (Math.abs(distance) >= 6) seek(touch.value + distance / Math.min(video.clientHeight * 0.8, 220));
  });
  video.onlostpointercapture = () => {
    touch = null;
  };
}
