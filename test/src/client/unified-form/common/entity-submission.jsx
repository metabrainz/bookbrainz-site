// eslint-disable-next-line import/no-unassigned-import
import '../../../../test-helpers/setup';
import {applyMiddleware, createStore} from 'redux';
import {cleanup, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {restore, stub} from 'sinon';
import ContentTab from '../../../../../src/client/unified-form/content-tab/content-tab';
import {I18nextProvider} from 'react-i18next';
import {Provider} from 'react-redux';
import React from 'react';
import {RecentlyUsed} from '../../../../../src/client/unified-form/common/recently-used';
import ReduxThunk from 'redux-thunk';
import SearchEntityCreate from '../../../../../src/client/unified-form/common/search-entity-create-select';
import createDebounce from 'redux-debounce';
import {createInstance} from 'i18next';
import {createRootReducer} from '../../../../../src/client/unified-form/helpers';
import {expect} from 'chai';
import {fromJS} from 'immutable';
import request from 'superagent';
// eslint-disable-next-line import/no-internal-modules
import translation from '../../../../../public/locales/en/translation.json';


const savedId = '00000000-0000-4000-8000-000000000001';

describe('Creating a related entity in the unified form', () => {
	afterEach(() => {
		cleanup();
		restore();
	});

	async function openForm(type = 'publisher') {
		const duplicate = type === 'duplicate';
		const props = {
			allIdentifierTypes: [],
			authorTypes: [{id: 1, label: 'Person'}, {id: 2, label: 'Group'}],
			editionGroupTypes: [],
			genderOptions: [],
			isUnifiedForm: true,
			languageOptions: [{id: 1, name: 'English'}],
			publisherTypes: [],
			seriesOrderingTypes: [],
			submissionUrl: '/create/handler',
			workTypes: []
		};
		const store = createStore(createRootReducer(), fromJS({
			Works: duplicate ? {original: {
				defaultAlias: {languageId: 1, name: 'Original work', sortName: 'Original work'},
				id: 'original', text: 'Original work', type: 'Work'
			}} : {},
			nameSection: {language: 1, name: 'My edition'}
		}), applyMiddleware(createDebounce({keystroke: 250}), ReduxThunk));
		const i18n = createInstance();
		await i18n.init({lng: 'en', resources: {en: {translation}}});
		stub(RecentlyUsed, 'getItems').returns([]);
		stub(request, 'get').returns({query: () => Promise.resolve({body: [], text: '[]'})});
		const send = stub();
		const timeout = stub().returnsThis();
		stub(request, 'post').returns({send, timeout});
		const onSubmitEdition = stub();
		const {container} = render(
			<Provider store={store}>
				<I18nextProvider i18n={i18n}>
					<form onSubmit={onSubmitEdition}>
						{duplicate ? <ContentTab {...props}/> : <SearchEntityCreate {...props} rowId="n0" type={type}/>}
					</form>
				</I18nextProvider>
			</Provider>
		);
		if (duplicate) {
			fireEvent.click(within(container).getByRole('button', {name: translation.common.button.duplicate}));
		}
		else {
			fireEvent.change(within(container).getByRole('textbox'), {target: {value: `My ${type}`}});
			await waitFor(() => expect(container.querySelector('.react-select__option')).to.exist, {timeout: 5000});
			fireEvent.click(container.querySelector('.react-select__option'));
		}
		const dialog = await screen.findByRole('dialog');
		if (type === 'editionGroup') {
			fireEvent.click(dialog.querySelector('#ac-enabled-check'));
		}
		const submit = dialog.querySelector('button[type="submit"]');
		return {dialog, onSubmitEdition, send, store, submit, timeout};
	}

	it('keeps the publisher form open on failure and adds the publisher after a retry', async () => {
		const {dialog, send, store, submit} = await openForm();
		send.onFirstCall().rejects(new Error('Could not save publisher'));
		send.onSecondCall().resolves({body: [{bbid: savedId, name: 'My publisher'}]});
		fireEvent.click(submit);
		await within(dialog).findByText(/Could not save publisher/u);
		expect(submit.disabled).to.be.false;
		expect(within(dialog).getAllByDisplayValue('My publisher')).to.have.length(2);
		expect(store.getState().get('Publishers').size).to.equal(0);
		fireEvent.click(submit);
		await waitFor(() => expect(screen.queryByRole('dialog')).to.be.null);
		expect(store.getState().getIn(['nameSection', 'name'])).to.equal('My edition');
		expect(store.getState().getIn(['editionSection', 'publisher', savedId, 'text'])).to.equal('My publisher');
		expect(store.getState().getIn(['submissionSection', 'submitError'])).to.equal('');
	});

	it('shows the server error in the dialog and lets the editor correct the name', async () => {
		const {dialog, send, store, submit} = await openForm();
		send.onFirstCall().rejects(Object.assign(new Error('Bad request'), {response: {body: {error: 'Change the name'}}}));
		send.onSecondCall().resolves({body: [{bbid: savedId, name: 'Fixed'}]});
		fireEvent.click(submit);
		await within(dialog).findByText(/Change the name/u);
		fireEvent.change(within(dialog).getAllByDisplayValue('My publisher')[0], {target: {value: 'Fixed'}});
		await waitFor(() => expect(store.getState().getIn(['nameSection', 'name'])).to.equal('Fixed'));
		fireEvent.click(submit);
		expect(store.getState().getIn(['submissionSection', 'submitError'])).to.equal('');
		await waitFor(() => expect(screen.queryByRole('dialog')).to.be.null);
		expect(send.secondCall.args[0][0].nameSection.name).to.equal('Fixed');
	});

	it('allows recovery from a timeout or a response without a saved entity ID', async () => {
		const {dialog, send, store, submit, timeout} = await openForm();
		send.onFirstCall().rejects(Object.assign(new Error('Timeout'), {timeout: 60000}));
		send.onSecondCall().resolves({body: [{}]});
		send.onThirdCall().resolves({body: [{bbid: savedId, defaultAlias: {name: 'My publisher'}}]});
		async function expectUnconfirmedSave() {
			fireEvent.click(submit);
			await within(dialog).findByText(/Could not confirm the save/u);
			expect(screen.queryByRole('dialog')).to.equal(dialog);
			expect(submit.disabled).to.be.false;
			expect(store.getState().get('Publishers').size).to.equal(0);
		}
		await expectUnconfirmedSave();
		await expectUnconfirmedSave();
		expect(timeout.calledWith({deadline: 60000})).to.be.true;
		fireEvent.click(submit);
		await waitFor(() => expect(screen.queryByRole('dialog')).to.be.null);
		expect(store.getState().getIn(['editionSection', 'publisher', savedId, 'text'])).to.equal('My publisher');
	});

	for (const type of ['author', 'editionGroup', 'series', 'work', 'duplicate']) {
		it(`keeps the ${type} form open on failure and restores the edition after a retry`, async () => {
			const {dialog, onSubmitEdition, send, store, submit} = await openForm(type);
			expect(submit.disabled).to.be.false;
			send.onFirstCall().rejects(new Error('Save failed'));
			send.onSecondCall().resolves({body: [{bbid: savedId, name: 'Saved'}]});
			fireEvent.click(submit);
			await within(dialog).findByText(/Save failed/u);
			fireEvent.click(submit);
			await waitFor(() => expect(screen.queryByRole('dialog')).to.be.null);
			const state = store.getState();
			expect(state.getIn(['nameSection', 'name'])).to.equal('My edition');
			const section = {author: 'Authors', duplicate: 'Works', editionGroup: 'EditionGroups', series: 'Series', work: 'Works'}[type];
			expect(state.get(section).size).to.equal(type === 'duplicate' ? 2 : 1);
			expect(state.get(section).some(item => item.get('id') === savedId)).to.be.true;
			expect(onSubmitEdition.called).to.be.false;
		});
	}

	it('prevents duplicate submissions and lets the editor cancel after a failed save', async () => {
		const {dialog, send, store, submit} = await openForm();
		let rejectSave;
		send.returns(new Promise((resolve, reject) => { rejectSave = reject; }));
		fireEvent.click(submit);
		expect(submit.disabled).to.be.true;
		fireEvent.submit(submit.form);
		fireEvent.keyDown(dialog, {key: 'Escape', keyCode: 27});
		fireEvent.click(dialog);
		expect(send.calledOnce).to.be.true;
		expect(store.getState().get('entityModalIsOpen')).to.be.true;
		expect(dialog.querySelector('button.close')).to.be.null;
		rejectSave(new Error('Save failed'));
		await within(dialog).findByText(/Save failed/u);
		fireEvent.click(dialog.querySelector('button.close'));
		await waitFor(() => expect(screen.queryByRole('dialog')).to.be.null);
		expect(store.getState().getIn(['nameSection', 'name'])).to.equal('My edition');
		expect(store.getState().getIn(['submissionSection', 'submitError'])).to.equal('');
		expect(store.getState().get('Publishers').size).to.equal(0);
	});
});
