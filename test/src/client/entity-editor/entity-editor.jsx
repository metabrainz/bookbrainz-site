// eslint-disable-next-line import/no-unassigned-import
import '../../../test-helpers/setup';
import * as React from 'react';
import {applyMiddleware, createStore} from 'redux';
import {createRootReducer, getEntitySection, getValidator} from '../../../../src/client/entity-editor/helpers';
import {fireEvent, render} from '@testing-library/react';
import {stub, useFakeTimers} from 'sinon';
import EntityEditor from '../../../../src/client/entity-editor/entity-editor';
import {Provider} from 'react-redux';
import ReduxThunk from 'redux-thunk';
import createDebounceMiddleware from '../../../../src/client/helpers/debounce-middleware';
import {expect} from 'chai';
import {fromJS} from 'immutable';
import request from 'superagent';


const KEYSTROKE_DEBOUNCE_TIME = 250;

const initialState = {
	nameSection: {
		disambiguation: '',
		language: 42,
		name: 'Old name',
		sortName: 'Name, Old'
	}
};

const props = {
	action: 'edit',
	entityType: 'work',
	heading: 'Edit Work',
	identifierTypes: [],
	languageOptions: [{id: 42, name: 'English'}],
	relationshipTypes: [],
	submissionUrl: '/work/ba446064-90a5-447b-abe5-139be547da2e/edit/handler',
	workTypes: []
};

describe('EntityEditor', () => {
	let clock;
	let postStub;
	let sendStub;

	// Same store setup as in src/client/entity-editor/controller.js
	function renderEditor() {
		const store = createStore(
			createRootReducer(props.entityType),
			fromJS(initialState),
			applyMiddleware(createDebounceMiddleware(KEYSTROKE_DEBOUNCE_TIME), ReduxThunk)
		);
		const EntitySection = getEntitySection(props.entityType);
		return render(
			<Provider store={store}>
				<EntityEditor validate={getValidator(props.entityType)} {...props}>
					<EntitySection/>
				</EntityEditor>
			</Provider>
		);
	}

	function getSubmittedState() {
		return fromJS(sendStub.firstCall.args[0]).toJS();
	}

	beforeEach(() => {
		// Only fake the timers which the debounce middleware uses, React needs the others
		clock = useFakeTimers({toFake: ['setTimeout', 'clearTimeout']});
		// The request never completes, so the editor does not try to leave the page
		sendStub = stub().returns(new Promise(() => {
			// Stays pending
		}));
		postStub = stub(request, 'post').returns({send: sendStub});
	});

	afterEach(() => {
		postStub.restore();
		clock.restore();
	});

	it('should submit a name which was typed right before submitting (BB-702)', () => {
		const {container, getByDisplayValue} = renderEditor();

		fireEvent.change(getByDisplayValue('Old name'), {target: {value: 'New name'}});
		fireEvent.submit(container.querySelector('form'));

		expect(postStub.calledOnceWith(props.submissionUrl)).to.be.true;
		expect(getSubmittedState().nameSection.name).to.equal('New name');
	});

	it('should submit every field which was changed right before submitting', () => {
		const {container, getByDisplayValue} = renderEditor();
		// The revision note is the last textarea of the form, after the annotation
		const [revisionNote] = Array.from(container.querySelectorAll('textarea')).slice(-1);

		fireEvent.change(getByDisplayValue('Old name'), {target: {value: 'New name'}});
		fireEvent.change(getByDisplayValue('Name, Old'), {target: {value: 'Name, New'}});
		fireEvent.change(revisionNote, {target: {value: 'Fixed the name'}});
		fireEvent.submit(container.querySelector('form'));

		const submittedState = getSubmittedState();
		expect(submittedState.nameSection.name).to.equal('New name');
		expect(submittedState.nameSection.sortName).to.equal('Name, New');
		expect(submittedState.submissionSection.note).to.equal('Fixed the name');
	});
});
