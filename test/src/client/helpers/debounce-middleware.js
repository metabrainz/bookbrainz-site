import {applyMiddleware, createStore} from 'redux';
import createDebounceMiddleware from '../../../../src/client/helpers/debounce-middleware';
import {debounceUpdateAnnotation} from '../../../../src/client/entity-editor/annotation-section/actions';
import {debounceUpdateRevisionNote} from '../../../../src/client/entity-editor/submission-section/actions';
import {expect} from 'chai';
import thunk from 'redux-thunk';
import {useFakeTimers} from 'sinon';


const WAIT = 250;
function debounced(type, payload) {
	return {meta: {debounce: 'keystroke'}, payload, type};
}

function reducer(state = {}, action) {
	if (action.type.startsWith('UPDATE_')) {
		return {...state, [action.type]: action.payload};
	}
	return state;
}
describe('debounce middleware', () => {
	let clock;
	let received;
	let store;
	beforeEach(() => {
		clock = useFakeTimers();
		received = [];
		// Records every action which gets past the debounce middleware
		function recorder() {
			return (next) => (action) => {
				received.push(action);
				return next(action);
			};
		}
		store = createStore(reducer, applyMiddleware(createDebounceMiddleware(WAIT), thunk, recorder));
	});
	afterEach(() => {
		clock.restore();
	});

	it('should hold back a debounced action until the wait time has passed', () => {
		store.dispatch(debounced('UPDATE_NAME', 10));
		expect(store.getState()).to.deep.equal({});
		clock.tick(WAIT);
		expect(store.getState()).to.deep.equal({UPDATE_NAME: 10});
	});
	it('should keep updates to two different fields', () => {
		store.dispatch(debounced('UPDATE_NAME', 10));
		store.dispatch(debounced('UPDATE_AGE', 20));

		clock.tick(WAIT);
		expect(store.getState()).to.deep.equal({UPDATE_AGE: 20, UPDATE_NAME: 10});
	});
	it('should let a thunk see an update that is still waiting', () => {
		store.dispatch(debounced('UPDATE_NAME', 'Dune'));

		let seenState;
		store.dispatch((dispatch, getState) => {
			seenState = getState();
		});
		expect(seenState).to.deep.equal({UPDATE_NAME: 'Dune'});
	});
	it('should only deliver the last of several updates to the same field', () => {
		store.dispatch(debounced('UPDATE_NAME', 'D'));
		store.dispatch(debounced('UPDATE_NAME', 'Du'));
		expect(store.getState()).to.deep.equal({});

		clock.tick(WAIT);
		expect(store.getState()).to.deep.equal({UPDATE_NAME: 'Du'});
	});
	it('should keep updates to different rows which share an action type', () => {
		store.dispatch(debounced('UPDATE_ALIAS_NAME', {rowId: 0, value: 'first'}));
		store.dispatch(debounced('UPDATE_ALIAS_NAME', {rowId: 1, value: 'second'}));
		expect(store.getState()).to.deep.equal({UPDATE_ALIAS_NAME: {rowId: 0, value: 'first'}});

		clock.tick(WAIT);
		expect(store.getState()).to.deep.equal({UPDATE_ALIAS_NAME: {rowId: 1, value: 'second'}});
	});
	it('should let a waiting update through before any other action, and only once', () => {
		store.dispatch(debounced('UPDATE_NAME', 'Dune'));
		store.dispatch({type: 'SHOW_ALIAS_EDITOR'});
		expect(received).to.deep.equal([
			debounced('UPDATE_NAME', 'Dune'),
			{type: 'SHOW_ALIAS_EDITOR'}
		]);

		clock.tick(WAIT);
		expect(received).to.have.lengthOf(2);
	});
	it('should restart the wait when the same field is updated again', () => {
		store.dispatch(debounced('UPDATE_NAME', 'D'));
		clock.tick(WAIT - 50);
		store.dispatch(debounced('UPDATE_NAME', 'Du'));
		clock.tick(WAIT - 50);
		expect(received).to.deep.equal([]);

		clock.tick(50);
		expect(received).to.deep.equal([debounced('UPDATE_NAME', 'Du')]);
	});
	it('should also hold back actions which carry their data in `value` instead of `payload`', () => {
		// The annotation and the revision note are the only debounced actions of this kind
		const annotationUpdate = debounceUpdateAnnotation('Some annotation');
		const revisionNoteUpdate = debounceUpdateRevisionNote('Some note');

		store.dispatch(annotationUpdate);
		expect(received).to.deep.equal([]);

		store.dispatch(revisionNoteUpdate);
		expect(received).to.deep.equal([annotationUpdate]);

		clock.tick(WAIT);
		expect(received).to.deep.equal([annotationUpdate, revisionNoteUpdate]);
	});
});
