import {
	UPDATE_BEGIN_AREA,
	UPDATE_BEGIN_DATE,
	UPDATE_ENDED,
	UPDATE_END_AREA,
	UPDATE_END_DATE,
	UPDATE_GENDER,
	UPDATE_TYPE
} from '../../../../src/client/entity-editor/author-section/actions';
import {UPDATE_ORDER_TYPE, UPDATE_SERIES_TYPE} from '../../../../src/client/entity-editor/series-section/actions';
import {Map as ImmutableMap} from 'immutable';
import {TOGGLE_AUTHOR_CREDIT} from '../../../../src/client/entity-editor/author-credit-editor/actions';
import {UPDATE_AREA} from '../../../../src/client/entity-editor/publisher-section/actions';
import {createRootReducer} from '../../../../src/client/unified-form/helpers';
import {dumpEdition} from '../../../../src/client/unified-form/action';
import {expect} from 'chai';


describe('Unified Form root reducer', () => {
	it('should reset all entity section states on DUMP_EDITION', () => {
		const rootReducer = createRootReducer();
		let state = rootReducer(ImmutableMap(), {type: '@@INIT'});

		// Simulate filling fields in the create entity sidebar (Author / Publisher / EditionGroup / Series)
		state = rootReducer(state, {payload: 1, type: UPDATE_TYPE});
		state = rootReducer(state, {payload: 2, type: UPDATE_GENDER});
		state = rootReducer(state, {payload: '1990-01-01', type: UPDATE_BEGIN_DATE});
		state = rootReducer(state, {payload: '2020-01-01', type: UPDATE_END_DATE});
		state = rootReducer(state, {payload: true, type: UPDATE_ENDED});
		state = rootReducer(state, {payload: {id: 1, text: 'India'}, type: UPDATE_BEGIN_AREA});
		state = rootReducer(state, {payload: {id: 2, text: 'UK'}, type: UPDATE_END_AREA});
		state = rootReducer(state, {payload: {id: 3, text: 'USA'}, type: UPDATE_AREA});
		state = rootReducer(state, {type: TOGGLE_AUTHOR_CREDIT});
		state = rootReducer(state, {payload: {newType: 2}, type: UPDATE_ORDER_TYPE});
		state = rootReducer(state, {payload: {seriesType: 'Author'}, type: UPDATE_SERIES_TYPE});

		// Opening the sidebar again dispatches DUMP_EDITION
		state = rootReducer(state, dumpEdition('author'));

		expect(state.get('authorSection').toJS()).to.deep.equal({
			beginDate: '',
			endDate: '',
			ended: false,
			gender: null,
			type: null
		});
		expect(state.get('publisherSection').toJS()).to.deep.equal({
			beginDate: {day: '', month: '', year: ''},
			endDate: {day: '', month: '', year: ''},
			ended: false,
			type: null
		});
		expect(state.get('editionGroupSection').toJS()).to.deep.equal({
			authorCreditEnable: true,
			type: null
		});
		expect(state.get('seriesSection').toJS()).to.deep.equal({
			orderType: 1,
			seriesItems: {},
			seriesType: 'Work'
		});
	});
});
