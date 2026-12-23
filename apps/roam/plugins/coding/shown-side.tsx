// Which session's area is showing at the coding app's frame, shared so the rail's thing rows can offer "Open in new
// pane": the app's frame provides one store, each session frame registers its area's `SessionSide` while it shows, and
// the rail reads it. A store, not context state: a session frame's mount or unmount tells the rail's menus without
// re-rendering the rail's rows otherwise.

import { namedContext } from "@earendil-works/pi-roam/v1/web";
import type { SessionSide } from "@earendil-works/pi-roam/v1/web/transcript";
import { type ReactNode, useContext, useLayoutEffect, useState, useSyncExternalStore } from "react";
import { codingPlugin } from "./plugin.ts";

/** The showing session area's opener: what the rail's "Open in new pane" calls, and its subscribers. */
type Store = {
	read(): SessionSide | undefined;
	/** `side` shows now (none: no session frame shows). */
	show(side: SessionSide | undefined): void;
	/** `was` stopped showing: clears it where it is what shows now (another session frame may have taken it). */
	hide(was: SessionSide): void;
	subscribe(listener: () => void): () => void;
};

/** A store holding the `SessionSide` showing (see the file's head). */
function storeOf(): Store {
	let side: SessionSide | undefined;
	const listeners = new Set<() => void>();
	const emit = () => {
		for (const listener of listeners) listener();
	};
	return {
		read: () => side,
		show: (next) => {
			if (side === next) return;
			side = next;
			emit();
		},
		hide: (was) => {
			if (side !== was) return;
			side = undefined;
			emit();
		},
		subscribe: (listener) => {
			listeners.add(listener);
			return () => {
				listeners.delete(listener);
			};
		},
	};
}

const ShownSideContext = namedContext<Store | undefined>(codingPlugin.id("shown-side"), undefined);

/** Provides the store a session frame registers in and the rail reads. */
export function ShownSideProvider({ children }: { readonly children: ReactNode }) {
	const [store] = useState(storeOf);
	return <ShownSideContext value={store}>{children}</ShownSideContext>;
}

/** The `SessionSide` of the session area showing under the coding app's frame, if one shows. */
export function useShownSide(): SessionSide | undefined {
	const store = useContext(ShownSideContext);
	return useSyncExternalStore(store?.subscribe ?? NO_SUBSCRIBE, store?.read ?? NO_SIDE);
}

/** Registers `side` as the session area showing while the calling session frame is mounted. */
export function useRegisterShownSide(side: SessionSide): void {
	const store = useContext(ShownSideContext);
	useLayoutEffect(() => {
		if (store === undefined) return undefined;
		store.show(side);
		return () => store.hide(side);
	}, [store, side]);
}

const NO_SUBSCRIBE = () => NO_OP;

const NO_OP = () => {};

const NO_SIDE = () => undefined;
