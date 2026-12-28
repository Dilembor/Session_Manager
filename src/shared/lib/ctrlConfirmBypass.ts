let ctrlPressed = false;
let lastCtrlClickAt = 0;
let listenersAttached = false;

const CTRL_CLICK_GRACE_MS = 1500;

function handleKeyDown(event: KeyboardEvent): void {
	if (event.key === "Control" || event.ctrlKey) {
		ctrlPressed = true;
	}
}

function handleKeyUp(event: KeyboardEvent): void {
	if (event.key === "Control" || !event.ctrlKey) {
		ctrlPressed = false;
	}
}

function handlePointerOrClick(event: MouseEvent | PointerEvent): void {
	const active = Boolean(event.ctrlKey);
	ctrlPressed = active;
	if (active) {
		lastCtrlClickAt = Date.now();
	} else if (
		event.type === "click" ||
		event.type === "pointerdown" ||
		event.type === "mousedown"
	) {
		lastCtrlClickAt = 0;
	}
}

function handleBlur(): void {
	ctrlPressed = false;
	lastCtrlClickAt = 0;
}

function handleVisibilityChange(): void {
	if (typeof document !== "undefined" && document.hidden) {
		ctrlPressed = false;
		lastCtrlClickAt = 0;
	}
}

function ensureCtrlListeners(): void {
	if (listenersAttached || typeof window === "undefined") {
		return;
	}
	listenersAttached = true;
	window.addEventListener("keydown", handleKeyDown, true);
	window.addEventListener("keyup", handleKeyUp, true);
	window.addEventListener("pointerdown", handlePointerOrClick, true);
	window.addEventListener("mousedown", handlePointerOrClick, true);
	window.addEventListener("click", handlePointerOrClick, true);
	window.addEventListener("blur", handleBlur, true);
	if (typeof document !== "undefined") {
		document.addEventListener("visibilitychange", handleVisibilityChange);
	}
}

ensureCtrlListeners();

export function isCtrlConfirmBypassActive(): boolean {
	ensureCtrlListeners();
	return (
		ctrlPressed ||
		(lastCtrlClickAt > 0 && Date.now() - lastCtrlClickAt < CTRL_CLICK_GRACE_MS)
	);
}

export function confirmWithCtrlBypass(message: string): boolean {
	if (isCtrlConfirmBypassActive()) {
		return true;
	}
	if (typeof window === "undefined") {
		return false;
	}
	return window.confirm(message);
}
