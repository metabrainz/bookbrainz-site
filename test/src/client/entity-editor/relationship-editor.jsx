/* eslint-env browser */
// eslint-disable-next-line import/no-unassigned-import
import '../../../test-helpers/setup';
import * as React from 'react';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {restore, spy, stub} from 'sinon';
import EntitySearchFieldOption from '../../../../src/client/entity-editor/common/entity-search-field-option';
import {I18nextProvider} from 'react-i18next';
import {RecentlyUsed} from '../../../../src/client/unified-form/common/recently-used';
import RelationshipModal from '../../../../src/client/entity-editor/relationship-editor/relationship-editor';
import {createInstance} from 'i18next';
import {expect} from 'chai';
import request from 'superagent';
// eslint-disable-next-line import/no-internal-modules
import translation from '../../../../public/locales/en/translation.json';


const SEARCH_TIMEOUT = 5000;

function noop() {
	return null;
}

function ControlledEntitySearch(props) {
	const [value, setValue] = React.useState(null);
	return <EntitySearchFieldOption {...props} value={value} onChange={setValue}/>;
}

const i18n = createInstance();
i18n.init({initAsync: false, lng: 'en', resources: {en: {translation}}});

const authorBaseEntity = {
	bbid: '11111111-1111-4111-8111-111111111111',
	defaultAlias: {name: 'Base Author'},
	type: 'Author'
};

const workBaseEntity = {
	bbid: '22222222-2222-4222-8222-222222222222',
	defaultAlias: {name: 'Base Work'},
	type: 'Work'
};

const seriesBaseEntity = {
	bbid: '66666666-6666-4666-8666-666666666666',
	defaultAlias: {name: 'Base Series'},
	type: 'Series'
};

const relationshipTypes = [
	{
		attributeTypes: [],
		childOrder: 1,
		deprecated: false,
		description: 'Indicates an author wrote a work.',
		id: 8,
		label: 'Writer',
		linkPhrase: 'wrote',
		parentId: null,
		reverseLinkPhrase: 'was written by',
		sourceEntityType: 'Author',
		targetEntityType: 'Work'
	},
	{
		attributeTypes: [],
		childOrder: 2,
		deprecated: false,
		description: 'Indicates an author founded a publisher.',
		id: 20,
		label: 'Founder',
		linkPhrase: 'founded',
		parentId: null,
		reverseLinkPhrase: 'was founded by',
		sourceEntityType: 'Author',
		targetEntityType: 'Publisher'
	},
	{
		attributeTypes: [],
		childOrder: 3,
		deprecated: false,
		description: 'Indicates a work is a translation of another work.',
		id: 56,
		label: 'Translation',
		linkPhrase: 'is a translation of',
		parentId: null,
		reverseLinkPhrase: 'has translation',
		sourceEntityType: 'Work',
		targetEntityType: 'Work'
	},
	{
		attributeTypes: [],
		childOrder: 4,
		deprecated: false,
		description: 'Series ordering relationship that should stay hidden.',
		id: 70,
		label: 'Series Item',
		linkPhrase: 'is part of',
		parentId: null,
		reverseLinkPhrase: 'contains',
		sourceEntityType: 'Work',
		targetEntityType: 'Series'
	}
];

const mockEntities = [
	{
		bbid: '33333333-3333-4333-8333-333333333333',
		defaultAlias: {name: 'Target Work One'},
		type: 'Work'
	},
	{
		bbid: '44444444-4444-4444-8444-444444444444',
		defaultAlias: {name: 'Target Work Two'},
		type: 'Work'
	},
	{
		bbid: '55555555-5555-4555-8555-555555555555',
		defaultAlias: {name: 'Target Publisher'},
		type: 'Publisher'
	}
];

function stubSearchAutocomplete(querySpy) {
	return stub(request, 'get').callsFake(() => ({
		query: (params) => {
			if (querySpy) {
				querySpy(params);
			}
			const types = Array.isArray(params.type) ? params.type : [params.type];
			const matches = mockEntities.filter(
				(entity) => types.includes(entity.type) &&
					entity.defaultAlias.name.toLowerCase().includes(params.q.toLowerCase())
			);
			return Promise.resolve({body: matches});
		}
	}));
}

function renderModal(props = {}) {
	return render(
		<I18nextProvider i18n={i18n}>
			<RelationshipModal
				baseEntity={authorBaseEntity}
				initRelationship={null}
				languageOptions={[]}
				relationshipTypes={relationshipTypes}
				{...props}
			/>
		</I18nextProvider>
	);
}

function getEntityInput() {
	return document.body.querySelector('input[id="react-select-relationshipEntitySearchField-input"]');
}

function getRelationshipInput() {
	const inputs = document.body.querySelectorAll('input[id^="react-select-"]');
	return Array.from(inputs).find(
		(input) => input.id !== 'react-select-relationshipEntitySearchField-input'
	);
}

function openRelationshipMenu() {
	const relInput = getRelationshipInput();
	fireEvent.keyDown(relInput, {key: 'ArrowDown', keyCode: 40});
	return relInput;
}

async function selectEntityOption(searchText, optionText) {
	const entityInput = getEntityInput();
	fireEvent.change(entityInput, {target: {value: searchText}});
	await waitFor(() => {
		if (!document.body.querySelector('.react-select__loading-indicator') &&
			!document.body.querySelector('.react-select__menu')) {
			fireEvent.keyDown(entityInput, {key: 'ArrowDown', keyCode: 40});
		}
		const matchingOption = Array.from(document.body.querySelectorAll('.react-select__option'))
			.find((element) => element.textContent.includes(optionText));
		expect(matchingOption).to.exist;
	}, {timeout: SEARCH_TIMEOUT});
	const option = Array.from(document.body.querySelectorAll('.react-select__option'))
		.find((element) => element.textContent.includes(optionText));
	fireEvent.click(option);
}

function getAddButton() {
	return screen.getByRole('button', {name: /add/i});
}

describe('RelationshipModal (BB-477)', () => {
	beforeEach(() => {
		stub(RecentlyUsed, 'getItems').returns([]);
		stub(RecentlyUsed, 'addItemToRecentlyUsed');
	});

	afterEach(() => {
		cleanup();
		restore();
	});

	it('enables relationship selection before an entity is chosen with type placeholders', () => {
		renderModal();
		openRelationshipMenu();

		const options = Array.from(document.body.querySelectorAll('.react-select__option'));
		expect(options.length).to.equal(2);
		expect(options[0].textContent).to.match(/Base Author wrote .*<Work>/);
		expect(options[1].textContent).to.match(/Base Author founded .*<Publisher>/);
	});

	it('allows selecting relationship type first, narrows entity search, and submits', async () => {
		const querySpy = spy();
		const onAddSpy = spy();
		stubSearchAutocomplete(querySpy);
		renderModal({onAdd: onAddSpy});

		openRelationshipMenu();
		const wroteOption = Array.from(document.body.querySelectorAll('.react-select__option'))
			.find((option) => option.textContent.includes('wrote'));
		fireEvent.click(wroteOption);

		expect(screen.getByText('Other entity (Work)')).to.exist;
		expect(getAddButton().disabled).to.be.true;

		await selectEntityOption('Target', 'Target Work One');

		expect(querySpy.calledOnce).to.be.true;
		expect(querySpy.firstCall.args[0].type).to.deep.equal(['Work']);
		expect(getAddButton().disabled).to.be.false;

		fireEvent.click(getAddButton());
		expect(onAddSpy.calledOnce).to.be.true;
		const addedRel = onAddSpy.firstCall.args[0];
		expect(addedRel.relationshipType.id).to.equal(8);
		expect(addedRel.sourceEntity.bbid).to.equal(authorBaseEntity.bbid);
		expect(addedRel.targetEntity.bbid).to.equal('33333333-3333-4333-8333-333333333333');
	});

	it('preserves relationship type and direction for bidirectional relationships', async () => {
		const onAddSpy = spy();
		stubSearchAutocomplete();
		renderModal({baseEntity: workBaseEntity, onAdd: onAddSpy});

		openRelationshipMenu();
		const options = Array.from(document.body.querySelectorAll('.react-select__option'));
		const reverseOption = options.find(
			(option) => (/<Work> is a translation of .*Base Work/).test(option.textContent)
		);
		expect(reverseOption).to.exist;
		fireEvent.click(reverseOption);

		await selectEntityOption('Target', 'Target Work One');
		fireEvent.click(getAddButton());

		expect(onAddSpy.calledOnce).to.be.true;
		const addedRel = onAddSpy.firstCall.args[0];
		expect(addedRel.relationshipType.id).to.equal(56);
		expect(addedRel.sourceEntity.bbid).to.equal('33333333-3333-4333-8333-333333333333');
		expect(addedRel.targetEntity.bbid).to.equal(workBaseEntity.bbid);
	});

	it('preserves compatible relationship type when changing or clearing entity, and clears when incompatible', async () => {
		const onAddSpy = spy();
		stubSearchAutocomplete();
		renderModal({onAdd: onAddSpy});

		// Select entity first, then relationship
		await selectEntityOption('Target', 'Target Work One');
		openRelationshipMenu();
		const wroteOption = Array.from(document.body.querySelectorAll('.react-select__option'))
			.find((option) => option.textContent.includes('wrote'));
		fireEvent.click(wroteOption);
		expect(getAddButton().disabled).to.be.false;

		// Clear entity: relationship type should stay selected, Add disabled
		const clearIndicators = document.body.querySelectorAll('.react-select__clear-indicator');
		fireEvent.mouseDown(clearIndicators[0]);
		expect(getAddButton().disabled).to.be.true;
		expect(document.body.textContent).to.match(/Base Author wrote .*<Work>/);

		// Clear relationship type: entity search label should restore both Publisher and Work
		const relClear = document.body.querySelectorAll('.react-select__clear-indicator');
		fireEvent.mouseDown(relClear[0]);
		expect(screen.getByText('Other entity (Publisher or Work)')).to.exist;

		// Re-select Work One and relationship, then switch to Work Two -> relationship stays!
		await selectEntityOption('Target', 'Target Work One');
		openRelationshipMenu();
		fireEvent.click(
			Array.from(document.body.querySelectorAll('.react-select__option'))
				.find((option) => option.textContent.includes('wrote'))
		);
		await selectEntityOption('Target', 'Target Work Two');
		expect(getAddButton().disabled).to.be.false;
		fireEvent.click(getAddButton());
		expect(onAddSpy.firstCall.args[0].relationshipType.id).to.equal(8);
		expect(onAddSpy.firstCall.args[0].targetEntity.bbid).to.equal('44444444-4444-4444-8444-444444444444');
	});

	it('clears relationship type when switching to an entity of an incompatible type', async () => {
		stubSearchAutocomplete();
		renderModal();

		// Select Work One, then select "wrote"
		await selectEntityOption('Target', 'Target Work One');
		openRelationshipMenu();
		fireEvent.click(
			Array.from(document.body.querySelectorAll('.react-select__option'))
				.find((option) => option.textContent.includes('wrote'))
		);
		expect(getAddButton().disabled).to.be.false;

		// Clear relationship, switch to Target Publisher, and verify only Publisher relationships show
		const relClear = document.body.querySelectorAll('.react-select__clear-indicator');
		fireEvent.mouseDown(relClear[1]);
		await selectEntityOption('Target', 'Target Publisher');
		expect(getAddButton().disabled).to.be.true;

		openRelationshipMenu();
		const options = Array.from(document.body.querySelectorAll('.react-select__option'));
		expect(options.length).to.equal(1);
		expect(options[0].textContent).to.match(/Base Author founded .*Target Publisher/);
	});

	it('excludes series membership relationship types 70-74 when base entity is Series', () => {
		renderModal({baseEntity: seriesBaseEntity});
		expect(screen.getByText(/No relationships are available/i)).to.exist;
	});
});

describe('EntitySearchFieldOption entity type badges', () => {
	beforeEach(() => {
		stub(RecentlyUsed, 'getItems').returns([]);
		stub(RecentlyUsed, 'addItemToRecentlyUsed');
	});

	afterEach(() => {
		cleanup();
		restore();
	});

	it('renders entity-type badges when multiple types are searchable', async () => {
		stubSearchAutocomplete();
		const {container} = render(
			<I18nextProvider i18n={i18n}>
				<ControlledEntitySearch
					type={['Work', 'Publisher']}
				/>
			</I18nextProvider>
		);
		const input = container.querySelector('input[id^="react-select"]');
		fireEvent.change(input, {target: {value: 'Target'}});

		const workOption = await screen.findByText(
			(_, element) => element.classList.contains('react-select__option') &&
				element.textContent.includes('Target Work One'),
			{},
			{timeout: SEARCH_TIMEOUT}
		);
		expect(workOption.querySelector('.entity-type-badge').textContent).to.equal('Work');

		const pubOption = Array.from(container.querySelectorAll('.react-select__option'))
			.find((option) => option.textContent.includes('Target Publisher'));
		expect(pubOption.querySelector('.entity-type-badge').textContent).to.equal('Publisher');

		fireEvent.click(pubOption);
		const singleValue = container.querySelector('.react-select__single-value');
		expect(singleValue.querySelector('.entity-type-badge').textContent).to.equal('Publisher');
	});

	it('does not render entity-type badges for single-type search fields', async () => {
		stubSearchAutocomplete();
		const {container} = render(
			<I18nextProvider i18n={i18n}>
				<EntitySearchFieldOption
					type="Work"
					onChange={noop}
				/>
			</I18nextProvider>
		);
		const input = container.querySelector('input[id^="react-select"]');
		fireEvent.change(input, {target: {value: 'Target'}});

		const workOption = await screen.findByText(
			(_, element) => element.classList.contains('react-select__option') &&
				element.textContent.includes('Target Work One'),
			{},
			{timeout: SEARCH_TIMEOUT}
		);
		expect(workOption.querySelector('.entity-type-badge')).to.be.null;
	});
});
