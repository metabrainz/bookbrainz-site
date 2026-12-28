// eslint-disable-next-line import/no-unassigned-import
import '../../../../test-helpers/setup';
import {I18nextProvider} from 'react-i18next';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {createInstance} from 'i18next';
import {expect} from 'chai';
import ProfileForm from '../../../../../src/client/components/forms/profile';
import React from 'react';
import {restore, stub} from 'sinon';
import request from 'superagent';
// eslint-disable-next-line import/no-internal-modules
import translation from '../../../../../public/locales/en/translation.json';


const i18n = createInstance();
i18n.init({initAsync: false, lng: 'en', resources: {en: {translation}}});

const SEARCH_TIMEOUT = 5000;

describe('ProfileForm', () => {
	let container;
	let fetchStub;

	beforeEach(() => {
		stub(request, 'get').callsFake(() => ({
			query: () => Promise.resolve({
				body: [{
					defaultAlias: {name: 'Test Area'},
					disambiguation: {comment: 'Country'},
					gid: '00000000-0000-4000-8000-000000000042',
					id: 42,
					name: 'Test Area',
					type: 'Area'
				}]
			})
		}));
		fetchStub = stub(globalThis, 'fetch').resolves({
			json: async () => ({error: 'Test submission'}),
			ok: false
		});

		({container} = render(
			<I18nextProvider i18n={i18n}>
				<ProfileForm
					editor={{
						area: null,
						bio: '',
						gender: null,
						id: 1,
						name: 'Test Editor',
						titleUnlockId: null
					}}
					genders={[]}
					titles={[]}
				/>
			</I18nextProvider>
		));
	});

	afterEach(() => {
		cleanup();
		restore();
	});

	it('keeps the selected area visible and submits its ID', async () => {
		const areaInput = container.querySelector('input[id^="react-select"]');
		fireEvent.change(areaInput, {target: {value: 'Test Area'}});
		const areaOption = await screen.findByText(
			(_, element) => element.classList.contains('react-select__option') &&
				element.textContent.includes('Test Area'),
			{},
			{timeout: SEARCH_TIMEOUT}
		);
		fireEvent.click(areaOption);

		expect(container.querySelector('.react-select__single-value').textContent)
			.to.contain('Test Area');

		fireEvent.submit(container.querySelector('form'));
		await waitFor(() => expect(fetchStub.calledOnce).to.be.true);

		const submittedData = JSON.parse(fetchStub.firstCall.args[0].body);
		expect(submittedData.areaId).to.equal(42);
	});
});
