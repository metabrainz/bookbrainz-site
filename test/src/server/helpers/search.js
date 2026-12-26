/*
 * Copyright (C) 2026  Ansh Goyal
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License along
 * with this program; if not, write to the Free Software Foundation, Inc.,
 * 51 Franklin Street, Fifth Floor, Boston, MA 02110-1301 USA.
 */

import * as search from '../../../../src/common/helpers/search';
import {createEditor, truncateEntities} from '../../../test-helpers/create-entities';
import chai from 'chai';
import orm from '../../../bookbrainz-data';
import {rejects} from 'node:assert';
import {stub} from 'sinon';


const {expect} = chai;
const {Editor} = orm;

describe('searchByName for editors', () => {
	const token = 'secret-access-token';
	let editorId;
	let searchStub;

	before(async () => {
		const editor = await createEditor();
		editorId = editor.get('id');
		await orm.func.externalServiceOauth.saveOauthToken(editorId, 'metabrainz', token, 'refresh', 0, ['profile'], orm);
		// The search index is not needed: the client answers with one hit for the editor
		if (!search.getClient()) {
			await search.init(orm, {node: 'http://127.0.0.1:1'});
		}
		searchStub = stub(search.getClient(), 'search').resolves({
			hits: {hits: [{_source: {id: editorId, type: 'Editor'}}], total: {value: 1}}
		});
	});

	after(async () => {
		searchStub.restore();
		await truncateEntities();
	});

	it('should give only the fields that the results show', async () => {
		const {results} = await search.searchByName(orm, 'name', 'editor');
		const editor = await new Editor({id: editorId}).fetch();
		expect(results).to.deep.equal([{
			defaultAlias: {name: editor.get('name')},
			id: editorId,
			name: editor.get('name'),
			privs: editor.get('privs'),
			type: 'Editor'
		}]);
	});

	it('should not give the OAuth tokens of the editor', async () => {
		const {results} = await search.searchByName(orm, 'name', 'editor');
		expect(JSON.stringify(results)).to.not.include(token);
	});
});

describe('Bulk indexing after a save', () => {
	let bulk;

	before(async () => {
		if (!search.getClient()) {
			await search.init(orm, {node: 'http://127.0.0.1:1'});
		}
	});
	beforeEach(() => {
		bulk = stub(search.getClient(), 'bulk');
	});
	afterEach(() => bulk.restore());

	it('limits retries when the search service is unavailable', async () => {
		const failure = new Error('Search unavailable');
		bulk.resolves({errors: false});
		bulk.onFirstCall().rejects(failure);
		bulk.onSecondCall().rejects(failure);
		await rejects(search._bulkIndexEntities([{bbid: 'a'}], {maxRetries: 1}), failure);
		expect(bulk.calledTwice).to.be.true;
	});

	it('stops retrying a persistently overloaded queue', async () => {
		bulk.resolves({errors: false});
		bulk.onFirstCall().resolves({errors: true, items: [{index: {_id: 'a', status: 429}}]});
		await rejects(search._bulkIndexEntities([{bbid: 'a'}], {maxRetries: 0}), /retry limit reached/);
		expect(bulk.calledOnce).to.be.true;
	});

	it('retries only rejected documents after a queue overload', async () => {
		bulk.onFirstCall().resolves({
			errors: true,
			items: [{index: {_id: 'a', status: 200}}, {index: {_id: 'b', status: 429}}]
		});
		bulk.onSecondCall().resolves({errors: false});
		await search._bulkIndexEntities([{bbid: 'a'}, {bbid: 'b'}], {maxRetries: 1});
		expect(bulk.calledTwice).to.be.true;
		expect(bulk.secondCall.args[0].body).to.have.length(2);
		expect(bulk.secondCall.args[0].body[1]).to.deep.equal({bbid: 'b'});
	});
});
