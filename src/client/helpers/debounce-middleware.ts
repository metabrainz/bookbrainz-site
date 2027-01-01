import type {AnyAction, Middleware} from 'redux';


/**
 * Checks whether two debounced actions update the same form field, in which
 * case the later one can safely replace the earlier one.
 * Rows of the alias and identifier editors share an action type and are told
 * apart by the row ID in their payload.
 * Two actions of the same type without a row ID are assumed to update the
 * same field. A debounced action which tells its fields apart in another way
 * (e.g. by an `id`) has to be handled here, otherwise its updates replace
 * each other.
 *
 * @param {AnyAction} first - A debounced action.
 * @param {AnyAction} second - Another debounced action.
 * @returns {boolean} True if both actions target the same field.
 */
function isSameField(first: AnyAction, second: AnyAction): boolean {
	return first.type === second.type &&
		first.payload?.rowId === second.payload?.rowId;
}

/**
 * Creates a Redux middleware which holds back actions marked with
 * `meta.debounce` until no further update to the same field has been
 * dispatched for the given time. This way typing in a field does not update
 * the store on every keystroke.
 *
 * A waiting action is only ever replaced by a newer update to the same field.
 * Any other action (including thunks such as the form submission) lets the
 * waiting action through first, so no update is lost and the order of actions
 * is preserved.
 *
 * This middleware has to come before redux-thunk in `applyMiddleware`,
 * otherwise thunks are run before it sees them and the form can be submitted
 * while an update is still waiting.
 *
 * @param {number} wait - The time to wait in milliseconds.
 * @returns {Middleware} The resulting debounce middleware.
 */
export default function createDebounceMiddleware(wait: number): Middleware {
	return () => (next) => {
		let pendingAction: AnyAction | null = null;
		let timer: ReturnType<typeof setTimeout>;

		function flushPendingAction() {
			clearTimeout(timer);
			const action = pendingAction;
			pendingAction = null;
			next(action);
		}

		return (action) => {
			const isDebounced = Boolean(action.meta?.debounce);
			if (pendingAction && !(isDebounced && isSameField(pendingAction, action))) {
				flushPendingAction();
			}
			if (!isDebounced) {
				return next(action);
			}

			clearTimeout(timer);
			pendingAction = action;
			timer = setTimeout(flushPendingAction, wait);
			return action;
		};
	};
}
