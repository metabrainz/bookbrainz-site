/* eslint-disable sort-keys */
import {createEditor, truncateEntities} from '../../../test-helpers/create-entities';
import {app} from '../../../fixtures/server';
import chai from 'chai';
import chaiHttp from 'chai-http';
import orm from '../../../bookbrainz-data';


chai.use(chaiHttp);
const {expect} = chai;
const {Revision} = orm;
const revisionAttribs = {
	authorId: 1,
	id: 1
};

describe('checkValidRevisionId', () => {
	before(async () => {
		await createEditor(1);
		await new Revision(revisionAttribs).save(null, {method: 'insert'});
	});
	after(truncateEntities);

	it('should not throw an error when revision id is valid and found', async () => {
		const revisionId = 1;
		const res = await chai.request(app).get(`/revision/${revisionId}`);
		expect(res.ok).to.be.true;
		expect(res).to.have.status(200);
	});
	it('should throw an error if requested id is invalid', async () => {
		const revisionId = 'hello';
		const res = await chai.request(app).get(`/revision/${revisionId}`);
		expect(res.ok).to.be.false;
		expect(res).to.have.status(400);
		expect(res.text).to.include(`Invalid revision id: ${revisionId}`);
	});
	it('should throw an error when revision id is a decimal', async () => {
		const revisionId = 1.367;
		const res = await chai.request(app).get(`/revision/${revisionId}`);
		expect(res.ok).to.be.false;
		expect(res).to.have.status(400);
		expect(res.text).to.include(`Invalid revision id: ${revisionId}`);
	});
	it('should throw an error when revision id is unavailable', async () => {
		const revisionId = 1367;
		const res = await chai.request(app).get(`/revision/${revisionId}`);
		expect(res.ok).to.be.false;
		expect(res).to.have.status(404);
		expect(res.text).to.include(`Revision #${revisionId} not found`);
	});
});

describe('GET /revision/:id', () => {
	const bio = 'a bio the revision page does not show';
	let author;
	let noteAuthor;
	before(async () => {
		author = await createEditor();
		noteAuthor = await createEditor();
		await author.save({bio}, {patch: true});
		await noteAuthor.save({bio}, {patch: true});
		await new Revision({authorId: author.get('id'), id: 1}).save(null, {method: 'insert'});
		await new orm.Note({authorId: noteAuthor.get('id'), content: 'a note', revisionId: 1}).save(null, {method: 'insert'});
	});
	after(truncateEntities);

	async function expectOnlyShownFields(path) {
		const res = await chai.request(app).get(path);
		expect(res).to.have.status(200);
		expect(res.text).to.include(author.get('name'));
		expect(res.text).to.include(noteAuthor.get('name'));
		expect(res.text).to.not.include(bio);
	}

	it('should show only the shown fields of the author and the note authors', () => expectOnlyShownFields('/revision/1'));

	it('should send only the shown fields of the author and the note authors as data', () => expectOnlyShownFields('/revision/1.data'));
});
