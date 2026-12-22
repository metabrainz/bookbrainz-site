// eslint-disable-next-line import/no-unassigned-import
import '../../../test-helpers/setup';
import {cleanup, fireEvent, render} from '@testing-library/react';
import EditorAchievementTab from '../../../../src/client/components/pages/parts/editor-achievements';
import {I18nextProvider} from 'react-i18next';
import React from 'react';
import {createInstance} from 'i18next';
import {expect} from 'chai';
// eslint-disable-next-line import/no-internal-modules
import translation from '../../../../public/locales/en/translation.json';


const first = {badgeUrl: '/first.svg', id: 1, name: 'Revisionist I', unlocked: true};
const second = {badgeUrl: '/second.svg', id: 2, name: 'Explorer I', unlocked: true};
const i18n = createInstance();
i18n.init({initAsync: false, lng: 'en', resources: {en: {translation}}});

function renderForm(saved = []) {
	const {container, queryByRole} = render(
		<I18nextProvider i18n={i18n}>
			<EditorAchievementTab
				isOwner
				achievement={{model: [first, second]}}
				currAchievement={{model: saved}}
				editor={{id: 1}}
			/>
		</I18nextProvider>
	);
	const form = container.querySelector('#rankSelectForm');
	const slots = form.querySelectorAll('.card');
	function drop(slot, badge) {
		const image = container.querySelector(`img[draggable="true"][src="${badge.badgeUrl}"]`);
		const data = new Map();
		const dataTransfer = {getData: data.get.bind(data), setData: data.set.bind(data)};
		fireEvent.dragStart(image, {dataTransfer});
		fireEvent.drop(slots[slot], {dataTransfer});
	}
	function values() {
		return ['rank1', 'rank2', 'rank3'].map(name => form.elements.namedItem(name).value);
	}
	return {drop, queryByRole, slots, values};
}

describe('Achievement badge slots', () => {
	afterEach(cleanup);

	it('rejects a duplicate drop without replacing the target badge', () => {
		const {drop, queryByRole, values} = renderForm();
		drop(0, first);
		drop(1, second);
		drop(1, first);
		expect(values()).to.deep.equal(['1', '2', '']);
		expect(queryByRole('alert').textContent).to.equal(translation.pages.achievements.duplicateBadge);
	});

	it('respects a saved badge in a later slot and allows moving it after clearing it', () => {
		const {drop, queryByRole, slots, values} = renderForm([{achievement: first, profileRank: 3}]);
		drop(0, first);
		expect(values()).to.deep.equal(['', '', '1']);
		expect(queryByRole('alert')).to.exist;
		fireEvent.click(slots[2]);
		expect(queryByRole('alert')).to.be.null;
		drop(0, first);
		expect(values()).to.deep.equal(['1', '', '']);
	});

	it('allows dropping on the same slot and reusing a replaced badge', () => {
		const {drop, queryByRole, values} = renderForm();
		drop(0, first);
		drop(0, first);
		expect(queryByRole('alert')).to.be.null;
		drop(0, second);
		drop(1, first);
		expect(values()).to.deep.equal(['2', '1', '']);
	});
});
