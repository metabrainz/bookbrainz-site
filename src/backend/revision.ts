/*
 * TODO: the Bookshelf models and the diff formatters are untyped, so the no-unsafe rules cannot hold here.
 * Replace the disables with proper types.
 */
/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-return */
import * as baseFormatter from './diff-formatters/base';
import * as entityFormatter from './diff-formatters/entity';
import * as languageSetFormatter from './diff-formatters/languageSet';
import * as publisherSetFormatter from './diff-formatters/publisherSet';
import * as releaseEventSetFormatter from './diff-formatters/releaseEventSet';
import type {EntityDiff, RevisionAuthor, RevisionDetail} from '../common/types/revision';
import type {EntityTypeString} from 'bookbrainz-data/lib/types/entity';
import type {ORM} from 'bookbrainz-data';
import _ from 'lodash';
import {makePromiseFromObject} from '../common/helpers/utils';


type Change = {path: string[]};

function formatAuthorChange(change: Change) {
	if (_.isEqual(change.path, ['beginDate'])) {
		return baseFormatter.formatScalarChange(change, 'Begin Date');
	}

	if (_.isEqual(change.path, ['endDate'])) {
		return baseFormatter.formatScalarChange(change, 'End Date');
	}

	if (_.isEqual(change.path, ['gender'])) {
		return baseFormatter.formatGenderChange(change);
	}

	if (_.isEqual(change.path, ['ended'])) {
		return baseFormatter.formatEndedChange(change);
	}
	if (_.isEqual(change.path, ['authorType']) ||
			_.isEqual(change.path, ['authorType', 'label'])) {
		return baseFormatter.formatTypeChange(change, 'Author Type');
	}

	if (_.isEqual(change.path, ['beginArea']) ||
			_.isEqual(change.path, ['beginArea', 'name'])) {
		return baseFormatter.formatAreaChange(change, 'Begin Area');
	}

	if (_.isEqual(change.path, ['endArea']) ||
			_.isEqual(change.path, ['endArea', 'name'])) {
		return baseFormatter.formatAreaChange(change, 'End Area');
	}

	return null;
}

function formatEditionChange(change: Change) {
	if (_.isEqual(change.path, ['editionGroupBbid'])) {
		return baseFormatter.formatScalarChange(change, 'EditionGroup');
	}

	if (publisherSetFormatter.changed(change)) {
		return publisherSetFormatter.format(change);
	}

	if (releaseEventSetFormatter.changed(change)) {
		return releaseEventSetFormatter.format(change);
	}

	if (languageSetFormatter.changed(change)) {
		return languageSetFormatter.format(change);
	}

	if (_.isEqual(change.path, ['width']) ||
			_.isEqual(change.path, ['height']) ||
			_.isEqual(change.path, ['depth']) ||
			_.isEqual(change.path, ['weight'])) {
		return baseFormatter.formatScalarChange(
			change, _.startCase(change.path[0])
		);
	}

	if (_.isEqual(change.path, ['pages'])) {
		return baseFormatter.formatScalarChange(change, 'Page Count');
	}

	if (_.isEqual(change.path, ['editionFormat']) ||
			_.isEqual(change.path, ['editionFormat', 'label'])) {
		return baseFormatter.formatTypeChange(change, 'Edition Format');
	}

	if (_.isEqual(change.path, ['editionStatus']) ||
			_.isEqual(change.path, ['editionStatus', 'label'])) {
		return baseFormatter.formatTypeChange(change, 'Edition Status');
	}

	return null;
}

function formatPublisherChange(change: Change) {
	if (_.isEqual(change.path, ['beginDate'])) {
		return baseFormatter.formatScalarChange(change, 'Begin Date');
	}

	if (_.isEqual(change.path, ['endDate'])) {
		return baseFormatter.formatScalarChange(change, 'End Date');
	}

	if (_.isEqual(change.path, ['ended'])) {
		return baseFormatter.formatEndedChange(change);
	}
	if (_.isEqual(change.path, ['publisherType']) ||
			_.isEqual(change.path, ['publisherType', 'label'])) {
		return baseFormatter.formatTypeChange(change, 'Publisher Type');
	}

	if (_.isEqual(change.path, ['area']) ||
			_.isEqual(change.path, ['area', 'name'])) {
		return baseFormatter.formatAreaChange(change);
	}

	return null;
}

function formatSeriesChange(change: Change) {
	if (_.isEqual(change.path, ['seriesOrderingType']) ||
			_.isEqual(change.path, ['seriesOrderingType', 'label'])) {
		return baseFormatter.formatTypeChange(change, 'Series Ordering Type');
	}
	if (_.isEqual(change.path, ['entityType'])) {
		return baseFormatter.formatTypeChange(change, 'Series Type');
	}
	return null;
}

function formatWorkChange(change: Change) {
	if (languageSetFormatter.changed(change)) {
		return languageSetFormatter.format(change);
	}
	if (_.isEqual(change.path, ['workType']) ||
			_.isEqual(change.path, ['workType', 'label'])) {
		return baseFormatter.formatTypeChange(change, 'Work Type');
	}

	return null;
}

function formatEditionGroupChange(change: Change) {
	if (_.isEqual(change.path, ['editionGroupType']) ||
			_.isEqual(change.path, ['editionGroupType', 'label'])) {
		return baseFormatter.formatTypeChange(change, 'Edition Group Type');
	}

	return [];
}

function diffRevisionsWithParents(orm: ORM, entityRevisions: any, entityType: EntityTypeString) {
	// entityRevisions - collection of *entityType*_revisions matching id
	const promises = entityRevisions.map(
		async (revision: any) => {
			const dataId = revision.get('dataId');
			const revisionEntity = revision.related('entity');
			const entityBBID = revisionEntity.get('bbid');
			const entity = await orm.func.entity.getEntity(orm, entityType, entityBBID);
			const isEntityDeleted = !entity.dataId;
			try {
				const parent = await revision.parent();
				let isNew = false;
				const isDeletion = !dataId;
				if (!parent) {
					isNew = Boolean(dataId);
				}
				return makePromiseFromObject({
					changes: revision.diff(parent),
					entity: revisionEntity,
					entityAlias: dataId ?
						revision.related('data').fetch({require: false, withRelated: ['aliasSet.defaultAlias', 'aliasSet.aliases']}) :
						orm.func.entity.getEntityParentAlias(
							orm, entityType, revision.get('bbid')
						),
					isDeletion,
					isEntityDeleted,
					isNew,
					revision
				});
			}
			// If calling .parent() is rejected (no parent rev), we still want to go ahead without the parent
			catch {
				return makePromiseFromObject({
					changes: revision.diff(null),
					entity: revisionEntity,
					entityAlias: dataId ?
						revision.related('data').fetch({require: false, withRelated: ['aliasSet.defaultAlias', 'aliasSet.aliases']}) :
						orm.func.entity.getEntityParentAlias(
							orm, entityType, revision.get('bbid')
						),
					isDeletion: !dataId,
					isEntityDeleted,
					isNew: Boolean(dataId),
					revision
				});
			}
		}
	);
	return Promise.all(promises);
}

function toRevisionAuthor({id, name, titleUnlock}: RevisionAuthor): RevisionAuthor {
	const title = titleUnlock?.title;
	return {id, name, titleUnlock: title ? {title: {description: title.description, title: title.title}} : null};
}

// Null when there is no revision with the id
export async function getRevisionPage(orm: ORM, {id}: {id: number}): Promise<{diffs: EntityDiff[], revision: RevisionDetail} | null> {
	const {AuthorRevision, EditionRevision, EditionGroupRevision, PublisherRevision, Revision, SeriesRevision, WorkRevision} = orm;

	async function createDiffs(EntityRevisionModel: any, entityType: EntityTypeString) {
		/**
		 * EntityRevisions can have duplicate ids
		 * the 'merge' and 'remove' options instructs the ORM to consider that normal instead of merging
		 * see https://github.com/bookshelf/bookshelf/pull/1846
		 */
		const entityRevisions = await EntityRevisionModel.forge()
			.where('id', id)
			.fetchAll({merge: false, remove: false, require: false, withRelated: 'entity'});
		return diffRevisionsWithParents(orm, entityRevisions, entityType);
	}

	/*
	 * Here, we need to get the Revision, then get all <Entity>Revision
	 * objects with the same ID, formatting each revision individually, then
	 * concatenating the diffs
	 */
	const revision = await new Revision({id}).fetch({
		require: false,
		withRelated: [
			'author',
			'author.titleUnlock.title',
			{
				'notes'(q: any) {
					q.orderBy('note.posted_at');
				}
			},
			'notes.author',
			'notes.author.titleUnlock.title'
		]
	});
	if (!revision) {
		return null;
	}

	const authorDiffs = await createDiffs(AuthorRevision, 'Author');
	const editionDiffs = await createDiffs(EditionRevision, 'Edition');
	const editionGroupDiffs = await createDiffs(EditionGroupRevision, 'EditionGroup');
	const publisherDiffs = await createDiffs(PublisherRevision, 'Publisher');
	const seriesDiffs = await createDiffs(SeriesRevision, 'Series');
	const workDiffs = await createDiffs(WorkRevision, 'Work');
	const diffs: EntityDiff[] = _.concat(
		entityFormatter.formatEntityDiffs(authorDiffs, 'Author', formatAuthorChange),
		entityFormatter.formatEntityDiffs(editionDiffs, 'Edition', formatEditionChange),
		entityFormatter.formatEntityDiffs(editionGroupDiffs, 'EditionGroup', formatEditionGroupChange),
		entityFormatter.formatEntityDiffs(publisherDiffs, 'Publisher', formatPublisherChange),
		entityFormatter.formatEntityDiffs(seriesDiffs, 'Series', formatSeriesChange),
		entityFormatter.formatEntityDiffs(workDiffs, 'Work', formatWorkChange)
	);

	const {author, createdAt, id: revisionId, isMerge, notes}: RevisionDetail = revision.toJSON();
	// The page shows only the id, name and title of each editor, not the whole editor row
	const revisionDetail: RevisionDetail = {
		author: toRevisionAuthor(author),
		createdAt,
		id: revisionId,
		isMerge,
		notes: notes.map((note) => ({...note, author: toRevisionAuthor(note.author)}))
	};
	return {diffs, revision: revisionDetail};
}
