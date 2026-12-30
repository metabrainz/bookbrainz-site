import * as search from '../../../../../src/common/helpers/search';
import {baseState, createEdition, createEditor, getRandomUUID, seedInitialState, truncateEntities} from '../../../../test-helpers/create-entities';
import {app} from '../../../../fixtures/server';
import chai from 'chai';
import chaiHttp from 'chai-http';
import {getEntityByBBID} from '../../../../../src/common/helpers/utils';
import orm from '../../../../bookbrainz-data';
import {stub} from 'sinon';


chai.use(chaiHttp);
const {expect} = chai;

describe('Edition routes with entity editing priv', () => {
	const aBBID = getRandomUUID();
	const inValidBBID = 'have-you-seen-the-fnords';
	let agent;
	before(async () => {
		await createEdition(aBBID);
		try {
			await createEditor(123456);
		}
		catch (error) {
			// console.log(error);
		}
		// Log in; use agent to use logged in session
		agent = await chai.request.agent(app);
		await agent.get('/cb');
	});
	after(truncateEntities);

	describe('Edition search indexing', () => {
		const isbn = '0-415-92484-7';
		let edition;
		let form;
		let indexStub;
		let isbnType;
		let language;

		before(async () => {
			language = await new orm.Language().fetch({require: true});
			isbnType = await new orm.IdentifierType({
				description: 'ISBN-10',
				displayTemplate: '{{value}}',
				entityType: 'Edition',
				label: 'ISBN-10',
				validationRegex: '^[0-9X-]+$'
			}).save(null, {method: 'insert'});
		});

		beforeEach(async () => {
			indexStub = stub(search.getClient(), 'index').resolves({});
			form = {
				...baseState,
				editionSection: {authorCreditEnable: false, pages: 240},
				identifierEditor: {n0: {type: isbnType.id, value: isbn}},
				nameSection: {...baseState.nameSection, language: language.id}
			};
			const created = await agent.post('/edition/create/handler').send(form);
			expect(created).to.have.status(200);
			edition = created.body;
			form.nameSection.id = edition.defaultAlias.id;
			form.editionSection.editionGroup = {id: edition.editionGroupBbid};
		});

		afterEach(() => indexStub.restore());

		function indexedIdentifiers() {
			// Creating an edition can also index its automatically created edition group.
			const write = indexStub.getCalls().findLast(({firstArg}) => firstArg.id === edition.bbid);
			expect(write, 'expected an index request for this edition').to.exist;
			return write.firstArg.body.identifiers;
		}

		async function editEdition() {
			indexStub.resetHistory();
			const edited = await agent.post(`/edition/${edition.bbid}/edit/handler`).send(form);
			expect(edited).to.have.status(200);
			return getEntityByBBID(orm, edition.bbid);
		}

		it('indexes the ISBN of a new edition', () => {
			expect(indexedIdentifiers()).to.deep.equal([{value: isbn}]);
		});

		it('keeps the ISBN in the search document after a page-count edit', async () => {
			const original = await getEntityByBBID(orm, edition.bbid);
			expect(original.pages).to.equal(240);
			expect(original.identifierSet.identifiers.map(({value}) => value)).to.deep.equal([isbn]);

			form.editionSection.pages = 241;
			const saved = await editEdition();
			expect(saved.pages).to.equal(241);
			expect(saved.identifierSet.identifiers.map(({value}) => value)).to.deep.equal([isbn]);
			expect(indexedIdentifiers()).to.deep.equal([{value: isbn}]);
		});

		it('indexes only the replacement ISBN after an edit', async () => {
			const replacement = '0-7486-0621-1';
			form.identifierEditor.n0.value = replacement;
			const saved = await editEdition();
			expect(saved.identifierSet.identifiers.map(({value}) => value)).to.deep.equal([replacement]);
			expect(indexedIdentifiers()).to.deep.equal([{value: replacement}]);
		});

		it('clears the indexed ISBN when the last identifier is removed', async () => {
			form.identifierEditor = {};
			const saved = await editEdition();
			expect(saved.identifierSetId).to.be.null;
			expect(indexedIdentifiers()).to.deep.equal([]);
		});
	});

	it('should throw an error if requested BBID is invalid', (done) => {
		agent
			.get(`/edition/${inValidBBID}`)
			.end((err, res) => {
				expect(err).to.be.null;
				expect(res).to.have.status(400);
				done();
			});
	});
	it('should not throw an error if creating new edition', async () => {
		const res = await agent
			.get('/edition/create');
		expect(res.ok).to.be.true;
		expect(res).to.have.status(200);
	});
	it('should not throw an error trying to edit an existing edition', async () => {
		const res = await agent
			.get(`/edition/${aBBID}/edit`);
		expect(res.ok).to.be.true;
		expect(res).to.have.status(200);
	});
	it('should not throw error while seeding edition', async () => {
		const data = {
			...seedInitialState,
			'editionSection.depth': 'nan',
			'editionSection.format': '',
			'editionSection.height': '139',
			'editionSection.pages': '499',
			'editionSection.publisher': '',
			'editionSection.releaseDate': 'invalid',
			'editionSection.weight': '453',
			'editionSection.width': '',
			'identifierEditor.t10': '0374533555'
		};
		const res = await agent.post('/edition/create').set('Origin', `http://127.0.0.1:${agent.app.address().port}`).send(data);
		expect(res.ok).to.be.true;
		expect(res).to.have.status(200);
	});
	it('should not throw not authorized error while seeding edition', async () => {
		const data = seedInitialState;
		const res = await chai.request(app).post('/edition/create').send(data);
		expect(res.ok).to.be.true;
		expect(res).to.have.status(200);
	});
	it('should not throw an error if requested edition BBID exists', async () => {
		const res = await chai.request(app)
			.get(`/edition/${aBBID}`);
		expect(res.ok).to.be.true;
		expect(res).to.have.status(200);
	});
});

describe('Edition routes without entity editing priv', () => {
	const aBBID = getRandomUUID();
	let agent;
	before(async () => {
		await createEdition(aBBID);
		await createEditor(123456, 0);
		// Log in; use agent to use logged in session
		agent = await chai.request.agent(app);
		await agent.get('/cb');
	});
	after(truncateEntities);

	it('should throw an error if trying to open edition create page', async () => {
		const res = await agent
			.get('/edition/create');
		expect(res.ok).to.be.false;
		expect(res).to.have.status(403);
		expect(res.res.statusMessage).to.equal('You do not have the privilege to access this route');
	});
	it('should throw an error trying to edit an existing edition', async () => {
		const res = await agent
			.get(`/edition/${aBBID}/edit`);
		expect(res.ok).to.be.false;
		expect(res).to.have.status(403);
		expect(res.res.statusMessage).to.equal('You do not have the privilege to access this route');
	});
	it('should throw an error when trying to delete an existing edition', async () => {
		const res = await agent
			.get(`/edition/${aBBID}/delete`);
		expect(res.ok).to.be.false;
		expect(res).to.have.status(403);
		expect(res.res.statusMessage).to.equal('You do not have the privilege to access this route');
	});
	it('should throw not authorized error while seeding edition', async () => {
		const data = seedInitialState;
		const res = await agent.post('/edition/create').set('Origin', `http://127.0.0.1:${agent.app.address().port}`).send(data);
		expect(res.ok).to.be.false;
		expect(res).to.have.status(403);
		expect(res.res.statusMessage).to.equal('You do not have the privilege to access this route');
	});
});

