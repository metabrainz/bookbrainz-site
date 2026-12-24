/*
 * Copyright (C) 2016  Max Prettyjohns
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

import * as achievement from '../src/server/helpers/achievement';
import * as common from './common';
import * as testData from '../data/test-data.js';
import orm from './bookbrainz-data';
import rewire from 'rewire';


const {Editor, Revision, bookshelf} = orm;

const Achievement = rewire('../src/server/helpers/achievement.js');

const sprinterThreshold = 10;

function rewireNothing() {
	return common.rewire(Achievement, {});
}

/**
 * Inserts revisions for the test editor, each created a given number of
 * seconds in the past. The age is computed by the database in UTC, which is
 * how revision.created_at is stored, so the result doesn't depend on the
 * time zone of the machine running the tests or on the time of day.
 * @param {number[]} agesInSeconds - age of each revision to create
 * @returns {Promise} - resolves once all the revisions are inserted
 */
function createRevisionsWithAge(agesInSeconds) {
	return Promise.all(agesInSeconds.map(
		(age) => new Revision({
			authorId: testData.editorAttribs.id,
			createdAt: bookshelf.knex.raw(
				"(now() AT TIME ZONE 'utc') - (? * interval '1 second')",
				[age]
			)
		}).save(null, {method: 'insert'})
	));
}

function expectIds(rev) {
	return common.expectIds('sprinter', rev);
}

export default function tests() {
	beforeEach(
		() => testData.createEditor().then(() => testData.createSprinter())
	);
	afterEach(testData.truncate);

	const test1 = common.testAchievement(
		rewireNothing(),
		() => testData.sprinterHelper(sprinterThreshold)
			.then(() => new Editor({name: testData.editorAttribs.name}).fetch())
			.then((editor) => achievement.processEdit(orm, editor.id))
			.then((edit) => edit.sprinter.Sprinter),
		expectIds('')
	);
	it('should be given to someone with 10 revisions in an hour', test1);

	const test2 = common.testAchievement(
		rewireNothing(),
		() => testData.sprinterHelper(sprinterThreshold - 1)
			.then(() => new Editor({name: testData.editorAttribs.name}).fetch())
			.then((editor) => achievement.processEdit(orm, editor.id))
			.then((edit) => edit.sprinter.Sprinter),
		common.expectFalse()
	);
	it('should not be given to someone with 9 revisions in an hour', test2);

	// The one-hour window must be relative to now, not to the start of the day
	const test3 = common.testAchievement(
		rewireNothing(),
		() => createRevisionsWithAge(
			// 10 revisions, all a little more than one hour old
			Array.from({length: sprinterThreshold}, (_, index) => 3660 + index * 30)
		)
			.then(() => new Editor({name: testData.editorAttribs.name}).fetch())
			.then((editor) => achievement.processEdit(orm, editor.id))
			.then((edit) => edit.sprinter.Sprinter),
		common.expectFalse()
	);
	it('should not be given to someone with 10 revisions that are all older than an hour', test3);

	const test4 = common.testAchievement(
		rewireNothing(),
		() => createRevisionsWithAge([
			// 9 revisions within the last hour...
			...Array.from({length: sprinterThreshold - 1}, (_, index) => 60 + index * 60),
			// ...plus a few more from earlier, which must not be counted
			3900, 4200, 4500
		])
			.then(() => new Editor({name: testData.editorAttribs.name}).fetch())
			.then((editor) => achievement.processEdit(orm, editor.id))
			.then((edit) => edit.sprinter.Sprinter),
		common.expectFalse()
	);
	it('should only count revisions from the last hour', test4);

	const test5 = common.testAchievement(
		rewireNothing(),
		() => createRevisionsWithAge([
			// 10 revisions within the last hour, plus older ones
			...Array.from({length: sprinterThreshold}, (_, index) => 60 + index * 60),
			3900, 4200, 4500
		])
			.then(() => new Editor({name: testData.editorAttribs.name}).fetch())
			.then((editor) => achievement.processEdit(orm, editor.id))
			.then((edit) => edit.sprinter.Sprinter),
		expectIds('')
	);
	it('should be given to someone with 10 revisions in the last hour, ignoring older ones', test5);
}
