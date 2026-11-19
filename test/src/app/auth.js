import {RouterContextProvider} from 'react-router';
import {expect} from 'chai';
import {requireUser} from '../../../app/auth.server';
import {siteContext} from '../../../app/context';


function contextFor(user, session) {
	const context = new RouterContextProvider();
	context.set(siteContext, {session, user});
	return context;
}

describe('page access', () => {
	it('fails when request context was not initialized', () => {
		expect(() => new RouterContextProvider().get(siteContext)).to.throw('No value found for context');
	});

	it('lets an authenticated user through', () => {
		const context = contextFor({id: 7, name: 'editor', privs: 1}, {});
		expect(() => requireUser({context, url: new URL('http://localhost/editor/edit')})).not.to.throw();
	});

	it('redirects anonymous users and saves the return URL', () => {
		const session = {};
		const context = contextFor(null, session);
		let response;
		try { requireUser({context, url: new URL('http://localhost/editor/edit?tab=profile')}); }
		catch (error) { response = error; }
		expect(response.status).to.equal(303);
		expect(response.headers.get('Location')).to.equal('/auth');
		expect(session.redirectTo).to.equal('/editor/edit?tab=profile');
	});

	it('saves the page URL, not the data URL, on a client navigation', () => {
		const session = {};
		const context = contextFor(null, session);
		let response;
		try {
			requireUser({
				context,
				request: new Request('http://localhost/editor/edit.data?tab=profile&_routes=routes%2Feditor%2Fedit'),
				url: new URL('http://localhost/editor/edit?tab=profile')
			});
		}
		catch (error) { response = error; }
		expect(response.status).to.equal(303);
		expect(session.redirectTo).to.equal('/editor/edit?tab=profile');
	});
});
