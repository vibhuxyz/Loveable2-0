export interface DeltaBuffer {
  push: (text: string) => void;
  discard: () => void;
}

export function createDeltaBuffer(flush: (text: string) => void): DeltaBuffer {
  let pending = "";
  let frameHandle = 0;

  const run = () => {
    frameHandle = 0;
    const text = pending;
    pending = "";
    if (text) flush(text);
  };

  return {
    push: (text) => {
      pending += text;
      if (frameHandle === 0) frameHandle = requestAnimationFrame(run);
    },
    discard: () => {
      pending = "";
      if (frameHandle !== 0) cancelAnimationFrame(frameHandle);
      frameHandle = 0;
    },
  };
}
