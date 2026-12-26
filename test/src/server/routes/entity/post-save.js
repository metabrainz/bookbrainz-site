import * as achievement from '../../../../../src/server/helpers/achievement';
import * as search from '../../../../../src/common/helpers/search';
import {createSandbox} from 'sinon';
import {expect} from 'chai';
import {handleCreateMultipleEntities} from '../../../../../src/server/routes/entity/process-unified-form';
import {handleCreateOrEditEntity} from '../../../../../src/server/routes/entity/entity';


describe('Entity processing after a successful save', () => {
	const sandbox = createSandbox();
	let req;
	let res;
	let processEdit;
	let indexEntity;
	let transaction;

	beforeEach(() => {
		transaction = sandbox.stub();
		req = {app: {locals: {orm: {bookshelf: {transaction}}}}, user: {id: 1}};
		res = {send: sandbox.stub(), status: sandbox.stub().returnsThis()};
		processEdit = sandbox.stub(achievement, 'processEdit');
		indexEntity = sandbox.stub(search, 'indexEntity');
	});
	afterEach(() => sandbox.restore());

	it('still indexes and returns the saved entity when achievements fail', async () => {
		const saved = {revisionId: 42};
		const model = {toJSON: () => saved};
		transaction.resolves(model);
		processEdit.rejects(new Error('Achievement failed'));

		await handleCreateOrEditEntity(req, res, 'Work', {}, false);
		expect(indexEntity.calledOnceWithExactly(model)).to.be.true;
		expect(res.status.calledOnceWithExactly(200)).to.be.true;
		expect(res.send.calledOnceWithExactly(saved)).to.be.true;
	});

	it('keeps the achievement alert when indexing throws before returning a promise', async () => {
		transaction.resolves({toJSON: () => ({revisionId: 42})});
		processEdit.resolves({alert: [1]});
		indexEntity.throws(new Error('Search unavailable'));

		await handleCreateOrEditEntity(req, res, 'Work', {}, false);
		expect(res.status.calledOnceWithExactly(200)).to.be.true;
		expect(res.send.calledOnceWithExactly({alert: [1], revisionId: 42})).to.be.true;
	});

	it('returns success when both follow-up operations reject', async () => {
		transaction.resolves({toJSON: () => ({revisionId: 42})});
		processEdit.rejects(new Error('Achievement failed'));
		indexEntity.rejects(new Error('Search unavailable'));

		await handleCreateOrEditEntity(req, res, 'Work', {}, false);
		expect(processEdit.calledOnce).to.be.true;
		expect(indexEntity.calledOnce).to.be.true;
		expect(res.send.calledOnceWithExactly({revisionId: 42})).to.be.true;
	});

	it('continues processing later entities and handles a rejected bulk index request', async () => {
		req.body = {a: {type: 'Work'}, b: {type: 'Work'}};
		const first = {revisionId: 1};
		const second = {revisionId: 2};
		transaction.onFirstCall().resolves(first);
		transaction.onSecondCall().resolves(second);
		processEdit.onFirstCall().rejects(new Error('Achievement failed'));
		processEdit.onSecondCall().resolves({alert: [1]});
		sandbox.stub(search, 'getDocumentToIndex').callsFake(entity => ({id: entity.revisionId}));
		const bulk = sandbox.stub(search, '_bulkIndexEntities').rejects(new Error('Bulk indexing failed'));

		await handleCreateMultipleEntities(req, res);
		expect(processEdit.calledTwice).to.be.true;
		expect(second.alert).to.deep.equal([1]);
		expect(bulk.calledOnceWithExactly([{id: 1}, {id: 2}], {maxRetries: 3})).to.be.true;
		expect(res.send.calledOnceWithExactly([first, second])).to.be.true;
	});
});
