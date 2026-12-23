import {FormSubmissionError} from '../../../../src/common/helpers/error';
import {expect} from 'chai';
import {sendPromiseResult} from '../../../../src/server/helpers/handler';
import {stub} from 'sinon';


describe('sendPromiseResult', () => {
	it('sends a single error response when the operation fails', async () => {
		const res = {send: stub(), status: stub().returnsThis()};
		const cleanup = stub();
		await sendPromiseResult(res, Promise.reject(new FormSubmissionError()), cleanup);
		expect(res.status.calledOnceWithExactly(400)).to.be.true;
		expect(res.send.calledOnce).to.be.true;
		expect(cleanup.called).to.be.false;
	});

	it('does not respond twice when cleanup throws after deletion', async () => {
		const res = {send: stub(), status: stub().returnsThis()};
		res.send.callsFake(() => { res.headersSent = true; });
		await sendPromiseResult(res, Promise.resolve({id: 1}), stub().throws(new Error('Cleanup failed')));
		expect(res.send.calledOnce).to.be.true;
		expect(res.status.called).to.be.false;
	});

	it('does not respond twice when cleanup rejects after deletion', async () => {
		const deleted = {id: 1};
		const res = {send: stub(), status: stub().returnsThis()};
		res.send.callsFake(() => { res.headersSent = true; });
		const cleanup = stub().rejects(new Error('Search unavailable'));
		await sendPromiseResult(res, Promise.resolve(deleted), cleanup);
		expect(cleanup.calledOnceWithExactly(deleted)).to.be.true;
		expect(res.send.calledOnceWithExactly(deleted)).to.be.true;
		expect(res.status.called).to.be.false;
	});
});
