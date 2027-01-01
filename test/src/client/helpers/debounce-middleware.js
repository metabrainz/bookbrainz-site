import {applyMiddleware, createStore} from 'redux';
import createDebounceMiddleware from '../../../../src/client/helpers/debounce-middleware';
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
	let store;
	beforeEach(() => {
		clock = useFakeTimers();
		store = createStore(reducer, applyMiddleware(createDebounceMiddleware(WAIT), thunk));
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
});
