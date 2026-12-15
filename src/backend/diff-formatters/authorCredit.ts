/*
 * Copyright (C) 2020 Nicolas Pelletier
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.	See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License along
 * with this program; if not, write to the Free Software Foundation, Inc.,
 * 51 Franklin Street, Fifth Floor, Boston, MA 02110-1301 USA.
 */

// TODO: type the changes between revisions and remove the disables.
/* eslint-disable @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-return */
import * as set from './set';


type AuthorCreditNameT = {
	authorBbid: string,
	joinPhrase: string,
	name: string,
	position: number,
};


function authorCreditNameForDisplay(authorCreditName: AuthorCreditNameT) {
	if (!authorCreditName) {
		return ['-'];
	}
	return [`${authorCreditName.name}${authorCreditName.joinPhrase}`];
}

function authorCreditNamesForDisplay(rhs: {names: AuthorCreditNameT[]}) {
	return rhs?.names?.sort((a, b) => a.position - b.position)
		.map(authorCreditNameForDisplay);
}

type Change = {item?: {rhs?: {position: number}}, path: Array<string | number>};

function formatNewAuthorCredit(change: Change) {
	return set.formatNewSet(change, 'Author Credit', 'names', authorCreditNamesForDisplay);
}

function formatAuthorCreditAddOrDelete(change: Change) {
	const shownPosition = (change.item?.rhs?.position ?? -1) + 1;
	return set.formatItemAddOrDelete(
		change, `Author Credit ${shownPosition || 'removed'}`, authorCreditNamesForDisplay
	);
}

function formatAuthorCreditModified(change: Change) {
	return set.formatItemModified(change, `Author Credit ${Number(change.path[2]) + 1}`, ['names', 'name', 'position', 'authorBBID']);
}

export function format(change: Change) {
	return set.format(
		change, 'authorCredit', 'names',
		formatNewAuthorCredit,
		formatAuthorCreditAddOrDelete,
		formatAuthorCreditModified
	);
}

export function changed(change: Change) {
	return set.changed(change, 'authorCredit', 'names');
}
