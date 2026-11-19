/*
 * TODO: the Bookshelf models are untyped, so the no-unsafe rules cannot hold in the queries below.
 * Replace the disables with proper ORM types.
 */
/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-argument */
import {BadRequestError, NotFoundError} from '../common/helpers/error';
import type {CollectionDetail, PublicCollection} from '../common/types/collection';
import {ENTITY_TYPES, type EntityTypeString} from 'bookbrainz-data/lib/types/entity';
import type {EditorRef} from '../common/types/site';
import type {ORM} from 'bookbrainz-data';
import {isValidBBID} from '../common/helpers/utils';


/**
 * Fetches public collections for Show All Collections/Index Page
 * Fetches the last 'size' number of collections with offset 'from'
 *
 * @param {number} from - the offset value
 * @param {number} size - no. of last collections required
 * @param {string} entityType - entityType filter
 * @param {object} orm - the BookBrainz ORM, initialized during app setup
 * @returns {array} - orderedCollections
 */
export async function getOrderedPublicCollections(
	from: number, size: number, entityType: EntityTypeString | null, orm: ORM
): Promise<PublicCollection[]> {
	const allCollections = await new orm.UserCollection()
		.where((builder: {where: (column: string, value: unknown) => unknown}) => {
			builder.where('public', true);
			if (entityType) {
				builder.where('entity_type', entityType);
			}
		})
		.orderBy('last_modified', 'DESC')
		.fetchPage({
			limit: size,
			offset: from,
			withItemCount: true,
			withRelated: ['owner']
		});

	const collections: PublicCollection[] = allCollections ? allCollections.toJSON() : [];
	// The page shows only the id and name of the owner
	return collections.map(({owner, ...collection}) => ({...collection, owner: {id: owner.id, name: owner.name}}));
}

export function checkCollectionType(type: string | null): asserts type is EntityTypeString | null {
	if (type !== null && !ENTITY_TYPES.some((entityType) => entityType === type)) {
		throw new BadRequestError(`Type ${type} do not exist`);
	}
}

export async function getPublicCollectionsPage(orm: ORM, {from, size, type}: {from: number, size: number, type: string | null}) {
	checkCollectionType(type);
	// Fetch one more than required to know whether there is a next page
	const collections = await getOrderedPublicCollections(from, size + 1, type, orm);
	const limit = Math.max(0, size);
	return {
		entityTypes: [...ENTITY_TYPES],
		nextEnabled: collections.length > limit,
		results: collections.slice(0, limit)
	};
}

// The collection with the collaborators shaped as the search field of editors takes them
export async function getCollection(orm: ORM, {id, path}: {id: string, path: string}): Promise<CollectionDetail> {
	if (!isValidBBID(id)) {
		throw new BadRequestError('Invalid Collection ID', {originalUrl: path});
	}
	const collection = await new orm.UserCollection({id})
		.fetch({require: false, withRelated: ['collaborators.collaborator', 'items']});
	if (!collection) {
		throw new NotFoundError('Collection Not Found', {originalUrl: path});
	}
	const collectionJSON: Omit<CollectionDetail, 'collaborators'> & {collaborators: Array<{collaborator: EditorRef}>} =
		collection.toJSON();
	// The form gets only its fields, not the owner's or the collaborators' editor rows
	return {
		collaborators: collectionJSON.collaborators.map(({collaborator}) => ({id: collaborator.id, text: collaborator.name})),
		description: collectionJSON.description,
		entityType: collectionJSON.entityType,
		id: collectionJSON.id,
		items: collectionJSON.items.map(({bbid}) => ({bbid})),
		name: collectionJSON.name,
		ownerId: collectionJSON.ownerId,
		public: collectionJSON.public
	};
}
