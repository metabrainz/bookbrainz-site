import {baseState, createAuthor, createEditor, createRelationshipType, createWork, getRandomUUID, truncateEntities} from '../../../../test-helpers/create-entities';
import {createEntitiesHandler, makeEntityCreateOrEditHandler} from '../../../../../src/server/helpers/entityRouteUtils';
import {deleteRelationships, getDefaultAliasIndex, processMergeOperation, processSingleEntity} from '../../../../../src/server/routes/entity/entity';

import chai from 'chai';
import chaiAsPromised from 'chai-as-promised';
import orm from '../../../../bookbrainz-data';
import {stub} from 'sinon';


chai.use(chaiAsPromised);
const {expect} = chai;

const {Author, Work, Revision, WorkRevision, WorkHeader,
	Relationship, RelationshipSet, RelationshipType,
	bookshelf, util} = orm;

describe('Entity submission errors', () => {
	let res;
	beforeEach(() => {
		res = {send: stub(), status: stub().returnsThis()};
	});

	it('stops before transforming or saving an invalid form', async () => {
		const transform = stub();
		const submit = makeEntityCreateOrEditHandler('work', transform, 'typeId');
		await submit({body: {}, session: {}}, res);
		expect(res.status.calledOnceWithExactly(400)).to.be.true;
		expect(res.send.calledOnceWithExactly({error: 'Form contained invalid data'})).to.be.true;
		expect(transform.called).to.be.false;
	});

	it('handles a rejected merge transaction without exposing database details', async () => {
		const transaction = stub().rejects(new Error('Internal database error'));
		const submit = makeEntityCreateOrEditHandler('work', stub().returns({}), 'typeId', true);
		await submit({
			app: {locals: {orm: {bookshelf: {transaction}}}},
			body: {...baseState, workSection: {languages: [], type: null}},
			session: {mergeQueue: {mergingEntities: [{}, {}]}}
		}, res);
		expect(transaction.calledOnce).to.be.true;
		expect(res.status.calledOnceWithExactly(500)).to.be.true;
		expect(res.send.calledOnceWithExactly({error: 'An unhandled error occurred'})).to.be.true;
	});

	it('handles a failed lookup before saving a unified form', async () => {
		const getEntity = stub().rejects(new Error('Lookup failed'));
		await createEntitiesHandler({
			app: {locals: {orm: {func: {entity: {getEntity}}}}},
			body: {b0: {__isNew__: false, id: getRandomUUID(), type: 'Work'}}
		}, res);
		expect(getEntity.calledOnce).to.be.true;
		expect(res.status.calledOnceWithExactly(500)).to.be.true;
		expect(res.send.calledOnce).to.be.true;
	});
});

describe('getDefaultAliasIndex', () => {
	const defaultAlias = {
		default: true,
		id: 33,
		name: 'Bob'
	};
	const randomAliases = [
		{
			default: false,
			id: 1,
			name: 'Bob'
		},
		{
			default: false,
			id: 2,
			name: 'John'
		},
		{
			default: false,
			id: 100,
			name: 'Fnord'
		}
	];

	it('should return null if there is not aliasSet', () => {
		expect(getDefaultAliasIndex()).to.be.null;
		expect(getDefaultAliasIndex(null)).to.be.null;
		// eslint-disable-next-line no-undefined
		expect(getDefaultAliasIndex(undefined)).to.be.null;
	});

	it('should return null if there are no aliases in the aliasSet', () => {
		const aliasSet = {
			aliases: null
		};
		expect(getDefaultAliasIndex(aliasSet)).to.be.null;
		aliasSet.aliases = [];
		expect(getDefaultAliasIndex(aliasSet)).to.be.null;
	});

	it('should return 0 if there is no defaultAliasId and no alias marked as default', () => {
		const aliasSet = {
			aliases: randomAliases,
			defaultAliasId: null
		};
		expect(getDefaultAliasIndex(aliasSet)).to.equal(0);
	});

	it('should return the index of the first alias marked as default if there is no defaultAliasId', () => {
		const aliasSet = {
			aliases: [
				randomAliases[0],
				randomAliases[1],
				defaultAlias,
				randomAliases[2],
				defaultAlias
			],
			defaultAliasId: null
		};
		expect(getDefaultAliasIndex(aliasSet)).to.equal(2);
	});

	it("should return the index of the alias matching the set's defaultAliasId", () => {
		const aliasSet = {
			aliases: [...randomAliases, defaultAlias],
			defaultAliasId: 100
		};
		expect(getDefaultAliasIndex(aliasSet)).to.equal(2);
	});

	it("should return the index of the alias matching the set's defaultAliasId if it is a string", () => {
		const aliasSet = {
			aliases: [...randomAliases, defaultAlias],
			defaultAliasId: '100'
		};
		expect(getDefaultAliasIndex(aliasSet)).to.equal(2);
	});
});

describe('deleteRelationships', () => {
	let author;
	let editor;
	let relationshipTypeData;

	before(async () => {
		editor = await createEditor();

		// Create RelationshipType Data
		relationshipTypeData = {
			description: 'test descryption',
			label: 'test label',
			linkPhrase: 'test phrase',
			reverseLinkPhrase: 'test reverse link phrase',
			sourceEntityType: 'Author',
			targetEntityType: 'Work'
		};
		const relationshipType = await new RelationshipType(relationshipTypeData)
			.save(null, {method: 'insert'});
		relationshipTypeData.id = relationshipType.id;
	});

	beforeEach(async () => {
		author = await createAuthor();
	});

	after(truncateEntities);

	it('it should return an empty array if there are no relationships to delete', async () => {
		author = await new Author({bbid: author.get('bbid')}).fetch({withRelated: 'relationshipSet.relationships'});
		const affectedEntities = await deleteRelationships(orm, null, author.toJSON());
		expect(affectedEntities).to.have.length(0);
	});

	it('it should return an empty array if the other entity is a deleted entity (no dataId)', async () => {
		// Create Entities
		const work = await createWork();

		// Create Relation and its data between two entites
		const relationshipData = {
			sourceBbid: author.get('bbid'),
			targetBbid: work.get('bbid'),
			typeId: 1
		};
		relationshipData.typeId = relationshipTypeData.id;
		const relationship = await new Relationship(relationshipData)
			.save(null, {method: 'insert'});

		// Create Relationship Set for Author Entity
		const authorRelationshipSet = await new RelationshipSet()
			.save(null, {method: 'insert'})
			.then(
				(model) =>
					model.relationships().attach([relationship]).then(() => model)
			);

		// Create Relationship Set for Work Entity
		const workRelationshipSet = await new RelationshipSet()
			.save(null, {method: 'insert'})
			.then(
				(model) =>
					model.relationships().attach([relationship]).then(() => model)
			);

		// Create a Revision for Entities
		const revision = await new Revision({authorId: editor.id})
			.save(null, {method: 'insert'});

		// Set the Entity Attributes as Required
		author.set('revisionId', revision.id);
		author.set('relationshipSetId', authorRelationshipSet.id);
		work.set('revisionId', revision.id);
		work.set('relationshipSetId', workRelationshipSet.id);

		// Save the Entities and Update the database
		await author.save(null, {method: 'update'});
		await work.save(null, {method: 'update'});

		// Create New Revision to delete Entity
		const revision2 = await new Revision({authorId: editor.id})
			.save(null, {method: 'insert'});

		// Delete Work Entity
		await new WorkRevision({
			bbid: work.get('bbid'),
			dataId: null,
			id: revision2.id
		}).save(null, {
			method: 'insert'
		});

		await new WorkHeader({
			bbid: work.get('bbid'),
			masterRevisionId: revision2.id
		}).save(null);

		const affectedEntities = await deleteRelationships(orm, null, author.toJSON());

		expect(affectedEntities).to.have.length(0);
	});

	it('it should return an array containing the other entity to modify' +
	' (this should also check that the returned entity model has a changed relationshipSetId)', async () => {
		// Create Entities
		const work = await createWork();

		// Create Relation and its data between two entites
		const relationshipData = {
			sourceBbid: author.get('bbid'),
			targetBbid: work.get('bbid'),
			typeId: 1
		};
		relationshipData.typeId = relationshipTypeData.id;
		const relationship = await new Relationship(relationshipData)
			.save(null, {method: 'insert'});

		// Create Relationship Set for Author Entity
		const authorRelationshipSet = await new RelationshipSet()
			.save(null, {method: 'insert'})
			.then(
				(model) =>
					model.relationships().attach([relationship]).then(() => model)
			);

		// Create Relationship Set for Work Entity
		const workRelationshipSet = await new RelationshipSet()
			.save(null, {method: 'insert'})
			.then(
				(model) =>
					model.relationships().attach([relationship]).then(() => model)
			);

		// Create a Revision for Entities
		const revision = await new Revision({authorId: editor.id})
			.save(null, {method: 'insert'});

		// Set the Entity Attributes as Required
		author.set('revisionId', revision.id);
		author.set('relationshipSetId', authorRelationshipSet.id);
		work.set('revisionId', revision.id);
		work.set('relationshipSetId', workRelationshipSet.id);

		// Save the Entities and Update the database
		await author.save(null, {method: 'update'});
		await work.save(null, {method: 'update'});

		// Fetch Refreshed Entities from database
		author = await new Author({bbid: author.get('bbid')}).fetch({withRelated: 'relationshipSet.relationships'});

		// Get Updated Work
		const affectedEntities = await deleteRelationships(orm, null, author.toJSON());

		expect(workRelationshipSet.id).to.not.equal(affectedEntities[0].get('relationshipSetId'));
		expect(affectedEntities).to.have.length(1);
	});

	it('it should delete only the relationships to the entity being deleted' +
	' (meaning if entity A has rels to B and C and I deleted B, A should still have a rel to C)', async () => {
		// Create Entities
		const workABBID = getRandomUUID();
		const workBBBID = getRandomUUID();
		let workA = await createWork(workABBID);
		const workB = await createWork(workBBBID);

		// Create Revision
		const revision = await new Revision({authorId: editor.id})
			.save(null, {method: 'insert'});

		// Create Relations between entity
		const relationshipDataA = {
			sourceBbid: author.get('bbid'),
			targetBbid: workA.get('bbid'),
			typeId: relationshipTypeData.id
		};
		const relationshipDataB = {
			sourceBbid: author.get('bbid'),
			targetBbid: workB.get('bbid'),
			typeId: relationshipTypeData.id
		};

		// Create Relationships for Entities
		const relationshipA = await new Relationship(relationshipDataA)
			.save(null, {method: 'insert'});

		const relationshipB = await new Relationship(relationshipDataB)
			.save(null, {method: 'insert'});

		// Create Relationship sets
		const authorRelationshipSet = await new RelationshipSet()
			.save(null, {method: 'insert'});
		await authorRelationshipSet.relationships().attach([relationshipA, relationshipB]);

		const workARelationshipSet = await new RelationshipSet()
			.save(null, {method: 'insert'});
		await workARelationshipSet.relationships().attach([relationshipA]);

		const workBRelationshipSet = await new RelationshipSet()
			.save(null, {method: 'insert'});
		await workBRelationshipSet.relationships().attach([relationshipB]);

		// Set the Entity Attributes as Required
		author.set('revisionId', revision.id);
		author.set('relationshipSetId', authorRelationshipSet.id);
		workA.set('revisionId', revision.id);
		workA.set('relationshipSetId', workARelationshipSet.id);
		workB.set('revisionId', revision.id);
		workB.set('relationshipSetId', workBRelationshipSet.id);

		// Save the Entities and Update the database
		await author.save(null, {method: 'update'});
		await workA.save(null, {method: 'update'});
		await workB.save(null, {method: 'update'});

		// Get updated Entity
		workA = await new Work({bbid: workA.get('bbid')}).fetch({withRelated: 'relationshipSet.relationships'});

		// Get list of Affected Entities
		const affectedEntities = await deleteRelationships(orm, null, workA.toJSON());

		const affectedEntityRelationshipSet = await new RelationshipSet({
			id: affectedEntities[0].get('relationshipSetId')
		}).fetch({withRelated: 'relationships'});

		expect(affectedEntities[0].get('bbid')).to.equal(author.get('bbid'));
		expect(affectedEntityRelationshipSet.id).to.not.equal(authorRelationshipSet.id);
		expect(affectedEntityRelationshipSet.related('relationships').toJSON()[0].targetBbid).to.be.equal(workB.get('bbid'));
		expect(affectedEntities).to.have.length(1);
	});

	it('it should return an array with multiple other entities to modify if there are relationships to multiple entities', async () => {
		// Create Entites
		const workABBID = getRandomUUID();
		const workBBBID = getRandomUUID();
		const workCBBID = getRandomUUID();
		const workA = await createWork(workABBID);
		const workB = await createWork(workBBBID);
		const workC = await createWork(workCBBID);

		// Create Revision
		const revision = await new Revision({authorId: editor.id})
			.save(null, {method: 'insert'});

		// Create Relations between entity
		const relationshipDataA = {
			sourceBbid: author.get('bbid'),
			targetBbid: workA.get('bbid'),
			typeId: relationshipTypeData.id
		};
		const relationshipDataB = {
			sourceBbid: author.get('bbid'),
			targetBbid: workB.get('bbid'),
			typeId: relationshipTypeData.id
		};
		const relationshipDataC = {
			sourceBbid: author.get('bbid'),
			targetBbid: workC.get('bbid'),
			typeId: relationshipTypeData.id
		};

		// Create Relationships for Entities
		const relationshipA = await new Relationship(relationshipDataA)
			.save(null, {method: 'insert'});

		const relationshipB = await new Relationship(relationshipDataB)
			.save(null, {method: 'insert'});

		const relationshipC = await new Relationship(relationshipDataC)
			.save(null, {method: 'insert'});

		// Create Relationship sets
		const authorRelationshipSet = await new RelationshipSet()
			.save(null, {method: 'insert'})
			.then(
				(model) =>
					model.relationships().attach([relationshipA, relationshipB, relationshipC]).then(() => model)
			);

		const workARelationshipSet = await new RelationshipSet()
			.save(null, {method: 'insert'})
			.then(
				(model) =>
					model.relationships().attach([relationshipA]).then(() => model)
			);

		const workBRelationshipSet = await new RelationshipSet()
			.save(null, {method: 'insert'})
			.then(
				(model) =>
					model.relationships().attach([relationshipB]).then(() => model)
			);

		const workCRelationshipSet = await new RelationshipSet()
			.save(null, {method: 'insert'})
			.then(
				(model) =>
					model.relationships().attach([relationshipC]).then(() => model)
			);

		// Set the Entity Attributes as Required
		author.set('revisionId', revision.id);
		author.set('relationshipSetId', authorRelationshipSet.id);
		workA.set('revisionId', revision.id);
		workA.set('relationshipSetId', workARelationshipSet.id);
		workB.set('revisionId', revision.id);
		workB.set('relationshipSetId', workBRelationshipSet.id);
		workC.set('revisionId', revision.id);
		workC.set('relationshipSetId', workCRelationshipSet.id);

		// Save the Entities and Update the database
		await author.save(null, {method: 'update'});
		await workA.save(null, {method: 'update'});
		await workB.save(null, {method: 'update'});
		await workC.save(null, {method: 'update'});

		// Get updated Entity
		author = await new Author({bbid: author.get('bbid')}).fetch({withRelated: 'relationshipSet.relationships'});

		// Get list of Affected Entities
		const affectedEntities = await deleteRelationships(orm, null, author.toJSON());

		expect(affectedEntities).to.have.length(3);
	});
});

describe('processMergeOperation', () => {
	let author1BBID;
	let author2BBID;
	let author1;
	let author2;

	before(async () => {
		author1BBID = getRandomUUID();
		author2BBID = getRandomUUID();
		author1 = await createAuthor(author1BBID);
		author2 = await createAuthor(author2BBID);
	});
	after(truncateEntities);
	afterEach(async () => {
		await util.truncateTables(bookshelf, ['bookbrainz.entity_redirect']);
	});

	it('should throw an error if there is no mergingEntities in the mergeQueue', () => {
		const mergeQueue = {mergingEntities: null};
		expect(
			processMergeOperation(orm, null, {mergeQueue}, author1, [author1], {})
		).to.be.rejectedWith('Merge handler called with no merge queue, aborting');
	});

	it('should throw an error if trying to merge into an entity not in the mergeQueue', () => {
		const anotherBBIB = getRandomUUID();
		const mergeQueue = {
			mergingEntities: {
				[anotherBBIB]: {},
				[author2BBID]: author2.toJSON()
			}
		};
		expect(
			processMergeOperation(orm, null, {mergeQueue}, author1, [author1], {})
		).to.be.rejectedWith('Entity being merged into does not appear in merge queue, aborting');
	});

	it('should add the entity to be merged to the returned entities', async () => {
		const author1Fetched = await Author.forge({bbid: author1BBID}).fetch();
		const mergeQueue = {
			entityType: 'Author',
			mergingEntities: {
				[author1BBID]: author1Fetched.toJSON(),
				[author2BBID]: author2.toJSON()
			}
		};
		const trx = await bookshelf.knex.transaction();
		const returnedEntities = await processMergeOperation(orm, trx, {mergeQueue}, author1Fetched, [author1Fetched], {});
		await trx.commit();
		const returnedEntitiesBBIDs = returnedEntities.map(entity => entity.get('bbid'));
		expect(returnedEntitiesBBIDs).to.include.members([author1BBID, author2BBID]);
	});

	it('should add the bbid of the merged entity to the entity_redirect table', async () => {
		const author1Fetched = await Author.forge({bbid: author1BBID}).fetch();
		const mergeQueue = {
			entityType: 'Author',
			mergingEntities: {
				[author1BBID]: author1Fetched.toJSON(),
				[author2BBID]: author2.toJSON()
			}
		};
		const trx = await bookshelf.knex.transaction();
		await processMergeOperation(orm, trx, {mergeQueue}, author1Fetched, [author1Fetched], {});
		await trx.commit();
		const redirects = await bookshelf.knex('bookbrainz.entity_redirect').select('source_bbid');
		expect(redirects[0].source_bbid).to.equal(author2BBID);
	});

	it('should modify the relationshipSet of any entity related to an entity being merged', async () => {
		const author1Fetched = await Author.forge({bbid: author1BBID}).fetch();
		const mergeQueue = {
			entityType: 'Author',
			mergingEntities: {
				[author1BBID]: author1Fetched.toJSON(),
				[author2BBID]: author2.toJSON()
			}
		};
		const author2Relationships = await new RelationshipSet({
			id: author2.get('relationshipSetId')
		}).fetch({withRelated: 'relationships'});
		const relatedEntityBBID = author2Relationships.related('relationships').toJSON()[0].targetBbid;

		const trx = await bookshelf.knex.transaction();
		const modifiedRelationshipSets = {};
		const returnedEntities = await processMergeOperation(orm, trx, {mergeQueue}, author1Fetched, [author1Fetched], modifiedRelationshipSets);
		await trx.commit();
		const relatedEntityNotMerged = returnedEntities.find(entity => entity.get('bbid') === relatedEntityBBID);
		expect(relatedEntityNotMerged).to.exist;
		expect(modifiedRelationshipSets).to.haveOwnProperty(relatedEntityBBID);
		// Removing the only relationship of an entity should set the relationshipSetId to 'null'
		expect(modifiedRelationshipSets[relatedEntityBBID]).to.be.null;
	});

	it('removes every merged-away relationship from a shared neighbor and keeps its other relationships', async () => {
		const survivor = await Author.forge({bbid: author1BBID}).fetch({
			withRelated: ['aliasSet.aliases', 'annotation', 'disambiguation', 'identifierSet', 'relationshipSet']
		});
		const secondSource = await createAuthor();
		const unrelatedAuthor = await createAuthor();
		const work = await createWork();
		const editor = await createEditor();
		const typeId = await createRelationshipType();
		const authorModels = [author2, secondSource, unrelatedAuthor];

		await bookshelf.knex.transaction(async (transacting) => {
			const revision = await Revision.forge({authorId: editor.id}).save(null, {transacting});
			const workRelationshipSet = await RelationshipSet.forge().save(null, {transacting});
			const relationshipIds = await Promise.all(authorModels.map(async (author) => {
				const relationship = await Relationship.forge({
					sourceBbid: author.get('bbid'),
					targetBbid: work.get('bbid'),
					typeId
				}).save(null, {transacting});
				const authorRelationshipSet = await RelationshipSet.forge().save(null, {transacting});
				await authorRelationshipSet.relationships().attach(relationship.id, {transacting});
				await author.save({
					relationshipSetId: authorRelationshipSet.id,
					revisionId: revision.id
				}, {transacting});
				return relationship.id;
			}));
			await workRelationshipSet.relationships().attach(relationshipIds, {transacting});
			await work.save({relationshipSetId: workRelationshipSet.id, revisionId: revision.id}, {transacting});
		});

		const mergingEntities = Object.fromEntries(
			[survivor, author2, secondSource].map(author => [author.get('bbid'), author.toJSON()])
		);
		const aliasSet = survivor.related('aliasSet');
		const aliases = aliasSet.related('aliases').toJSON().map(alias => ({
			...alias,
			default: alias.id === aliasSet.get('defaultAliasId')
		}));
		await bookshelf.knex.transaction(transacting => processSingleEntity(
			{aliases, relationships: []}, survivor.toJSON(), {mergeQueue: {mergingEntities}},
			'Author', orm, {id: editor.id}, {}, true, transacting
		));

		const savedWork = await Work.forge({bbid: work.get('bbid')})
			.fetch({withRelated: 'relationshipSet.relationships'});
		const savedRelationships = savedWork.related('relationshipSet').related('relationships').toJSON();
		expect(savedRelationships.map(relationship => relationship.sourceBbid))
			.to.deep.equal([unrelatedAuthor.get('bbid')]);
	});
});
