export interface SerialQueue {
  run<T>(task: () => Promise<T>): Promise<T>;
}

export function createSerialQueue(): SerialQueue {
  const state: { tail: Promise<unknown> } = { tail: Promise.resolve() };
  return {
    run<T>(task: () => Promise<T>): Promise<T> {
      const result = state.tail.then(task, task);
      state.tail = result.catch(() => undefined);
      return result;
    },
  };
}
