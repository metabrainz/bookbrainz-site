import type {EditorRef} from './site';
import type {EntityTypeString} from 'bookbrainz-data/lib/types/entity';


export type RevisionEntity = {
	bbid: string,
	defaultAlias?: {name: string},
	parentAlias?: {name: string},
	type: EntityTypeString
};

export type RevisionNote = {
	author: EditorRef,
	content: string,
	id: number
};

export type Revision = {
	// A string on the Express pages, which get the revisions as JSON
	createdAt: Date | string,
	editor: EditorRef,
	entities: RevisionEntity[],
	isMerge: boolean,
	notes?: RevisionNote[],
	revisionId: number
};

export type RevisionChange = {
	key: string,
	kind: 'N' | 'E' | 'D',
	lhs?: Array<string | number | null> | null,
	rhs?: Array<string | number | null> | null
};

export type RevisionAuthor = EditorRef & {
	titleUnlock?: {title: {description: string, title: string}} | null
};

export type EntityDiff = {
	changes: RevisionChange[],
	entity: RevisionEntity,
	entityRevision: {dataId?: number | null, isMerge: boolean},
	isDeletion: boolean,
	isNew: boolean
};

// A revision with its notes and the changes it made to each entity
export type RevisionDetail = {
	author: RevisionAuthor,
	createdAt: Date,
	id: number,
	isMerge: boolean,
	notes: Array<{author: RevisionAuthor, content: string, id: number, postedAt: Date}>
};
