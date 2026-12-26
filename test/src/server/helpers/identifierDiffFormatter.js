import {expect} from 'chai';
import {formatEntityDiffs} from '../../../../src/server/helpers/diffFormatters/entity';


const viaf = {type: {label: 'VIAF'}, typeId: 12, value: '34492515'};
const wikidata = {type: {label: 'Wikidata ID'}, typeId: 18, value: 'Q275893'};
const musicBrainz = {type: {label: 'MusicBrainz Artist ID'}, typeId: 2, value: '101d582b-3378-4001-b5ee-2cdcad00b40a'};

function format(before, after, changes = [{kind: 'E', path: ['identifierSet', 'id']}]) {
	const parentSet = {toJSON: () => ({identifiers: before})};
	const parentData = {related: () => parentSet};
	const [diff] = formatEntityDiffs([{
		changes,
		entity: {toJSON: () => ({})},
		parent: before && {related: () => parentData},
		revision: {toJSON: () => ({data: {identifierSet: after && {identifiers: after}}})}
	}], 'Author');
	return diff.changes;
}

describe('Revision identifiers', () => {
	it('shows only an inserted identifier when others shift (BB-754)', () => {
		const changes = [
			{index: 2, item: {kind: 'N', rhs: wikidata}, kind: 'A', path: ['identifierSet', 'identifiers']},
			{kind: 'E', lhs: viaf.value, path: ['identifierSet', 'identifiers', 0, 'value'], rhs: musicBrainz.value}
		];
		expect(format([viaf, wikidata], [musicBrainz, viaf, wikidata], changes)).to.deep.equal([
			{key: 'Identifiers', kind: 'N', rhs: [`MusicBrainz Artist ID: ${musicBrainz.value}`]}
		]);
	});

	it('ignores reordering and changes to internal IDs', () => {
		expect(format([viaf, wikidata], [wikidata, {...viaf, id: 123}])).to.deep.equal([]);
	});

	it('shows only the removed value when several identifiers have the same type', () => {
		const other = {...viaf, value: '123'};
		expect(format([viaf, other, wikidata], [other, wikidata])).to.deep.equal([
			{key: 'Identifiers', kind: 'D', lhs: ['VIAF: 34492515']}
		]);
	});

	it('shows the removal of one duplicate copy', () => {
		expect(format([viaf, viaf], [viaf])).to.deep.equal([
			{key: 'Identifiers', kind: 'D', lhs: ['VIAF: 34492515']}
		]);
	});

	it('shows the old and new values of a corrected identifier', () => {
		expect(format([viaf, wikidata], [wikidata, {...viaf, value: '123'}])).to.deep.equal([
			{key: 'Identifiers', kind: 'E', lhs: ['VIAF: 34492515'], rhs: ['VIAF: 123']}
		]);
	});

	it('distinguishes identical values from different identifier types', () => {
		const other = {...wikidata, value: viaf.value};
		expect(format([viaf], [viaf, other])).to.deep.equal([
			{key: 'Identifiers', kind: 'N', rhs: ['Wikidata ID: 34492515']}
		]);
	});

	it('handles the first and last identifier', () => {
		const added = {kind: 'N', path: ['identifierSet'], rhs: {identifiers: [viaf]}};
		const removed = {kind: 'D', lhs: {identifiers: [viaf]}, path: ['identifierSet']};
		expect(format(null, [viaf], [added])).to.deep.equal([{key: 'Identifiers', kind: 'N', rhs: ['VIAF: 34492515']}]);
		expect(format([viaf], null, [removed])).to.deep.equal([{key: 'Identifiers', kind: 'D', lhs: ['VIAF: 34492515']}]);
	});

	it('preserves unrelated changes in the same revision', () => {
		const changes = [
			{kind: 'E', path: ['identifierSet', 'id']},
			{kind: 'N', path: ['annotation'], rhs: {content: 'Updated source'}}
		];
		expect(format([viaf], [viaf, wikidata], changes)).to.deep.equal([
			{key: 'Annotation', kind: 'N', rhs: ['Updated source']},
			{key: 'Identifiers', kind: 'N', rhs: ['Wikidata ID: Q275893']}
		]);
	});
});
