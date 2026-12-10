// A tiny global store for toasts, so code outside React (the query client's
// mutation cache) can raise one.

type Toast = { id: number; message: string; kind: "error" | "success" };

const TOAST_DURATION_MS = 5000;

let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function dismissToast(id: number) {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

function showToast(message: string, kind: Toast["kind"]) {
  // Several mutations failing together (e.g. "complete all sets" offline)
  // should read as one problem, not a stack of identical toasts.
  if (toasts.some((t) => t.message === message)) return;
  const id = nextId++;
  toasts = [...toasts, { id, message, kind }];
  emit();
  setTimeout(() => dismissToast(id), TOAST_DURATION_MS);
}

export function showErrorToast(message: string) {
  showToast(message, "error");
}

export function showSuccessToast(message: string) {
  showToast(message, "success");
}

export function subscribeToasts(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getToasts() {
  return toasts;
}

const EMPTY: Toast[] = [];
export function getServerToasts() {
  return EMPTY;
}
