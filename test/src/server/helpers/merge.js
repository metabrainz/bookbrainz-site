import {expect} from 'chai';
import {getUniqueRelationships} from '../../../../src/server/helpers/merge';
import rewire from 'rewire';


const AUTHOR_BBID = 'aaaaaaaa-0000-0000-0000-000000000001';
const OTHER_AUTHOR_BBID = 'aaaaaaaa-0000-0000-0000-000000000002';
const WORK_BBID = 'bbbbbbbb-0000-0000-0000-000000000001';
const OTHER_WORK_BBID = 'bbbbbbbb-0000-0000-0000-000000000002';

/**
 * Creates a relationship the way it is formatted for the merge form
 * @param {object} overrides - values to replace the defaults with
 * @returns {object} - a relationship
 */
function makeRelationship(overrides = {}) {
	return {
		attributes: [],
		relationshipType: {id: 8},
		rowID: 'n1',
		sourceEntity: {bbid: AUTHOR_BBID},
		targetEntity: {bbid: WORK_BBID},
		...overrides
	};
}

describe('getUniqueRelationships', () => {
	it('should return an empty array if there are no relationships', () => {
		expect(getUniqueRelationships([])).to.deep.equal([]);
	});

	it('should collapse relationships with the same type, source, target and attributes', () => {
		const first = makeRelationship({rowID: 'n1'});
		const second = makeRelationship({rowID: 'n2'});

		const result = getUniqueRelationships([first, second]);

		expect(result).to.have.lengthOf(1);
	});

	it('should keep the first occurrence of a duplicate', () => {
		const first = makeRelationship({isAdded: false, rowID: 'n1'});
		const second = makeRelationship({isAdded: true, rowID: 'n2'});

		const [kept] = getUniqueRelationships([first, second]);

		expect(kept).to.equal(first);
	});

	it('should collapse any number of duplicates and keep the others in order', () => {
		const author = makeRelationship({rowID: 'n1'});
		const translator = makeRelationship({relationshipType: {id: 9}, rowID: 'n2'});
		const authorAgain = makeRelationship({rowID: 'n3'});
		const authorOnceMore = makeRelationship({rowID: 'n4'});

		const result = getUniqueRelationships([author, translator, authorAgain, authorOnceMore]);

		expect(result).to.deep.equal([author, translator]);
	});

	it('should keep relationships with a different type', () => {
		const result = getUniqueRelationships([
			makeRelationship({rowID: 'n1'}),
			makeRelationship({relationshipType: {id: 9}, rowID: 'n2'})
		]);

		expect(result).to.have.lengthOf(2);
	});

	it('should keep relationships with a different source', () => {
		const result = getUniqueRelationships([
			makeRelationship({rowID: 'n1'}),
			makeRelationship({rowID: 'n2', sourceEntity: {bbid: OTHER_AUTHOR_BBID}})
		]);

		expect(result).to.have.lengthOf(2);
	});

	it('should keep relationships with a different target', () => {
		const result = getUniqueRelationships([
			makeRelationship({rowID: 'n1'}),
			makeRelationship({rowID: 'n2', targetEntity: {bbid: OTHER_WORK_BBID}})
		]);

		expect(result).to.have.lengthOf(2);
	});

	it('should keep relationships with different attribute values', () => {
		const result = getUniqueRelationships([
			makeRelationship({attributes: [{attributeType: 2, value: {textValue: '1'}}], rowID: 'n1'}),
			makeRelationship({attributes: [{attributeType: 2, value: {textValue: '2'}}], rowID: 'n2'})
		]);

		expect(result).to.have.lengthOf(2);
	});

	it('should keep relationships with different attribute types', () => {
		const result = getUniqueRelationships([
			makeRelationship({attributes: [{attributeType: 1, value: {textValue: '1'}}], rowID: 'n1'}),
			makeRelationship({attributes: [{attributeType: 2, value: {textValue: '1'}}], rowID: 'n2'})
		]);

		expect(result).to.have.lengthOf(2);
	});

	it('should keep a relationship with attributes apart from one without', () => {
		const result = getUniqueRelationships([
			makeRelationship({rowID: 'n1'}),
			makeRelationship({attributes: [{attributeType: 2, value: {textValue: '1'}}], rowID: 'n2'})
		]);

		expect(result).to.have.lengthOf(2);
	});

	it('should collapse relationships with the same attributes, whatever their order', () => {
		const result = getUniqueRelationships([
			makeRelationship({
				attributes: [
					{attributeType: 1, value: {textValue: '3'}},
					{attributeType: 2, value: {textValue: '4'}}
				],
				rowID: 'n1'
			}),
			makeRelationship({
				attributes: [
					{attributeType: 2, value: {textValue: '4'}},
					{attributeType: 1, value: {textValue: '3'}}
				],
				rowID: 'n2'
			})
		]);

		expect(result).to.have.lengthOf(1);
	});

	it('should compare attributes loaded from the database, which have a type object', () => {
		const result = getUniqueRelationships([
			makeRelationship({attributes: [{type: {id: 2}, value: {textValue: '1'}}], rowID: 'n1'}),
			makeRelationship({attributes: [{type: {id: 2}, value: {textValue: '1'}}], rowID: 'n2'}),
			makeRelationship({attributes: [{type: {id: 2}, value: {textValue: '2'}}], rowID: 'n3'})
		]);

		expect(result.map(({rowID}) => rowID)).to.deep.equal(['n1', 'n3']);
	});
});

describe('merge form state', () => {
	const merge = rewire('../../../../src/server/routes/merge.ts');
	const entitiesToFormState = merge.__get__('entitiesToFormState');

	const author = {bbid: AUTHOR_BBID, defaultAlias: {name: 'Jane Author'}, type: 'Author'};

	/**
	 * Creates a work with the author as the only relationship, like the
	 * merge route loads it from the database
	 * @param {string} bbid - BBID of the work
	 * @param {number} relationshipId - id of the author relationship
	 * @returns {object} - the work
	 */
	function makeWork(bbid, relationshipId) {
		return {
			aliasSet: {
				aliases: [{
					id: relationshipId,
					language: {id: 1},
					name: 'The Book',
					primary: true,
					sortName: 'Book, The'
				}],
				defaultAliasId: relationshipId
			},
			bbid,
			relationships: [{
				attributeSet: null,
				attributeSetId: null,
				id: relationshipId,
				rendered: '',
				source: author,
				sourceBbid: AUTHOR_BBID,
				target: {bbid, type: 'Work'},
				targetBbid: bbid,
				type: {id: 8},
				typeId: 8
			}],
			type: 'Work'
		};
	}

	it('should list the author of two merged works only once', () => {
		const state = entitiesToFormState([
			makeWork(WORK_BBID, 101),
			makeWork(OTHER_WORK_BBID, 202)
		]);

		const relationships = Object.values(state.relationshipSection.relationships);
		expect(relationships).to.have.lengthOf(1);
		expect(relationships[0]).to.deep.include({isAdded: false});
		expect(relationships[0].sourceEntity.bbid).to.equal(AUTHOR_BBID);
		expect(relationships[0].targetEntity.bbid).to.equal(WORK_BBID);
	});

	it('should keep the authors of two merged works if they are different', () => {
		const otherWork = makeWork(OTHER_WORK_BBID, 202);
		otherWork.relationships[0].sourceBbid = OTHER_AUTHOR_BBID;
		otherWork.relationships[0].source = {...author, bbid: OTHER_AUTHOR_BBID};

		const state = entitiesToFormState([makeWork(WORK_BBID, 101), otherWork]);

		const relationships = Object.values(state.relationshipSection.relationships);
		expect(relationships).to.have.lengthOf(2);
		expect(relationships.map(({sourceEntity}) => sourceEntity.bbid))
			.to.have.members([AUTHOR_BBID, OTHER_AUTHOR_BBID]);
	});
});
