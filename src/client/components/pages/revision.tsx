/*
 * Copyright (C) 2015-2016  Stanisław Szcześniak
 *               2015-2016  Ben Ockmore
 *               2016       Sean Burke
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

import * as bootstrap from 'react-bootstrap';
import type {EntityDiff, RevisionAuthor, RevisionChange, RevisionDetail} from '../../../common/types/revision';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {formatDate, stringToHTMLWithLinks} from '../../helpers/utils';
import EntityLink from '../entity-link';
import {FontAwesomeIcon} from '@fortawesome/react-fontawesome';
import type {SiteUser} from '../../../common/types/site';
import type {TFunction} from 'i18next';
import _ from 'lodash';
import {faCodeBranch} from '@fortawesome/free-solid-svg-icons';
import request from 'superagent';
import {transformISODateForDisplay} from '../../helpers/entity';
import {useTranslation} from 'react-i18next';


const {Alert, Badge, Button, Col, Form, ListGroup, Row} = bootstrap;
const NOTE_ERROR_DURATION = 5000;

type Props = {
	diffs: EntityDiff[],
	revision: RevisionDetail,
	user?: SiteUser | null
};

function formatValueList(list: RevisionChange['lhs'], isChangeADate: boolean) {
	if (!list) {
		return null;
	}
	return list.map(
		(val, idx) => {
			const formattedValue = isChangeADate ? transformISODateForDisplay(val) : val?.toString();
			// eslint-disable-next-line react/no-array-index-key
			return <div key={`${idx}${val}`}>{formattedValue}</div>;
		}
	);
}

function formatChange(change: RevisionChange) {
	const isChangeADate = Boolean(change.key.toLowerCase().match(/\bdate\b/));
	if (change.kind === 'N') {
		return (
			<tr className="table-success" key={change.key}>
				<th scope="row">{change.key}</th>
				<td> — </td>
				<td>
					{formatValueList(change.rhs, isChangeADate)}
				</td>
			</tr>
		);
	}

	if (change.kind === 'E') {
		return (
			<tr className="table-warning" key={change.key}>
				<th scope="row">{change.key}</th>
				<td>
					{formatValueList(change.lhs, isChangeADate)}
				</td>
				<td>
					{formatValueList(change.rhs, isChangeADate)}
				</td>
			</tr>
		);
	}

	if (change.kind === 'D') {
		return (
			<tr className="table-danger" key={change.key}>
				<th scope="row">{change.key}</th>
				<td>
					{formatValueList(change.lhs, isChangeADate)}
				</td>
				<td> — </td>
			</tr>
		);
	}

	return null;
}

function getEntityDiff(diff: EntityDiff, translate: TFunction) {
	let mergeBadge = null;
	let deleteBadge = null;
	if (diff.isDeletion) {
		if (diff.entityRevision.isMerge) {
			mergeBadge = (
				<Badge
					pill className="merged margin-right-0-5 text-light"
					title={translate('pages.revision.entityMergedTitle', {type: translate(`common.entityType.${_.camelCase(diff.entity.type)}`)})}
				>{translate('pages.revision.badgeMerged')}
				</Badge>);
		}
		else {
			deleteBadge = (
				<Badge
					pill className="deletion margin-right-0-5 text-light"
					title={translate('pages.revision.entityDeletedTitle', {type: translate(`common.entityType.${_.camelCase(diff.entity.type)}`)})}
				>{translate('pages.revision.badgeDeleted')}
				</Badge>);
		}
	}
	return (
		<div key={diff.entity.bbid}>
			<h3>
				{diff.isNew &&
				<Badge
					pill className="new margin-right-0-5 text-light"
					title={translate('pages.revision.entityCreatedTitle', {type: translate(`common.entityType.${_.camelCase(diff.entity.type)}`)})}
				>{translate('pages.revision.badgeNew')}
				</Badge>}
				{mergeBadge}
				{deleteBadge}
				<EntityLink
					entity={diff.entity}
				/>
			</h3>
			{diff.changes.length ? (
				<table className="table table-bordered text-center">
					<tbody>
						{_.compact(diff.changes.map(formatChange))}
					</tbody>
				</table>) : null}
		</div>
	);
}

function formatTitle(author: RevisionAuthor, translate: TFunction) {
	if (author.titleUnlock?.title) {
		const authorTitle = author.titleUnlock.title;
		return `${authorTitle.title}: ${authorTitle.description}`;
	}
	return translate('pages.revision.noTitleSet');
}

export default function RevisionPage({diffs, revision, user = null}: Props) {
	const {t: translate} = useTranslation();
	const [note, setNote] = useState('');
	const [showNoteError, setShowNoteError] = useState(false);
	const noteErrorTimeout = useRef<ReturnType<typeof setTimeout>>();

	useEffect(() => () => clearTimeout(noteErrorTimeout.current), []);

	const handleCloseNoteError = useCallback(() => {
		clearTimeout(noteErrorTimeout.current);
		setShowNoteError(false);
	}, []);

	const handleNoteChange = useCallback((event: React.ChangeEvent<HTMLTextAreaElement>) => {
		setNote(event.target.value);
	}, []);

	const handleSubmit = useCallback((event: React.FormEvent) => {
		event.preventDefault();
		request.post(`/revision/${revision.id}/note`)
			.send({note})
			.then(() => {
				location.reload();
			})
			.catch(() => {
				clearTimeout(noteErrorTimeout.current);
				setShowNoteError(true);
				noteErrorTimeout.current = setTimeout(handleCloseNoteError, NOTE_ERROR_DURATION);
			});
	}, [handleCloseNoteError, note, revision.id]);

	let regularDiffs = diffs;
	let mergeDiffDivs: JSX.Element[] = [];

	if (revision.isMerge) {
		/**
		 * Separate entities between merged and not merged
		 */
		const mergeDiffs = _.filter(diffs, diff => diff.entityRevision.isMerge);
		regularDiffs = _.filter(diffs, diff => !diff.entityRevision.isMerge);

		/**
		 * We sort the merged entities diffs by number of changes.
		 * Display the entity we merge into at the bottom ('merges entity X and Y into Z')
		 */
		mergeDiffDivs = mergeDiffs
			.sort((a, b) => {
				if (!a.entityRevision.dataId) {
					return -1;
				}
				if (!b.entityRevision.dataId) {
					return 1;
				}
				return 0;
			})
			.map(diff => getEntityDiff(diff, translate));
	}

	const diffDivs = regularDiffs.map(diff => getEntityDiff(diff, translate));

	const editorTitle = formatTitle(revision.author, translate);

	const revisionNotes = revision.notes.map((revisionNote) => {
		const timeCreated = formatDate(new Date(revisionNote.postedAt), true);
		const noteAuthorTitle = formatTitle(revisionNote.author, translate);
		return (
			<ListGroup.Item
				key={revisionNote.id}
			>
				<div className="revision-note">
					<p className="note-content">
						{stringToHTMLWithLinks(revisionNote.content)}
					</p>
					<p className="text-right">
						—&nbsp;
						<a
							href={`/editor/${revisionNote.author.id}`}
							title={noteAuthorTitle}
						>
							{revisionNote.author.name}
						</a>
						, {`${timeCreated}`}
					</p>
				</div>
			</ListGroup.Item>
		);
	});

	const dateRevisionCreated = formatDate(new Date(revision.createdAt), true);
	return (
		<Row id="mergePage">
			<Col lg={12}>
				{showNoteError && (
					<Alert
						dismissible
						closeLabel={translate('common.button.close')}
						style={{
							maxWidth: 'calc(100% - 2rem)',
							position: 'fixed',
							right: '1rem',
							top: '1rem',
							zIndex: 1050
						}}
						variant="danger"
						onClose={handleCloseNoteError}
					>
						{translate('pages.revision.addNoteError')}
					</Alert>
				)}
				<h1>{translate('pages.revision.heading', {id: revision.id})}</h1>
				{revision.isMerge && (
					<div className="mergedEntities">
						<h3>
							<span
								className="round-color-icon"
								title={translate('pages.revisions.titleMerge')}
							>
								<FontAwesomeIcon
									flip="vertical" icon={faCodeBranch}
									transform="shrink-4"
								/>
							</span>
							{translate('pages.revision.mergesEntities', {count: mergeDiffDivs.length})}
						</h3>
						{mergeDiffDivs.slice(0, -1)}
						<h4>{translate('pages.revision.mergeInto')}</h4>
						{mergeDiffDivs.slice(-1)}
					</div>
				)}
				{diffDivs}
				<p className="text-right">
					{translate('pages.revision.createdBy')}&nbsp;
					<a
						href={`/editor/${revision.author.id}`}
						title={editorTitle}
					>
						{revision.author.name}
					</a>
					, {dateRevisionCreated}
				</p>

				<h3>{translate('pages.revision.notesHeading')}</h3>
				<ListGroup>
					{revisionNotes.length === 0 ? <p>{translate('pages.revision.noNotes')}</p> : revisionNotes}
				</ListGroup>
				{user &&
					<form
						className="margin-top-2"
						onSubmit={handleSubmit}
					>
						<Form.Group>
							<Form.Label>{translate('pages.revision.addNote')}</Form.Label>
							<Form.Control
								as="textarea"
								autoComplete="off"
								rows={6}
								value={note}
								onChange={handleNoteChange}
							/>
						</Form.Group>
						<Button
							className="float-right margin-top-1"
							title={translate('pages.revision.submitNoteTitle')}
							type="submit"
							variant="primary"
						>
							{translate('common.button.submit')}
						</Button>
					</form>
				}
			</Col>
		</Row>
	);
}
