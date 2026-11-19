import {PermissionDeniedError} from '../../../src/common/helpers/error';
import React from 'react';
import type {Route} from './+types/edit';
import UserCollectionForm from '../../../src/client/components/forms/userCollection';
import {requireUser} from '../../auth.server';
import {siteContext} from '../../context';
import {siteErrors} from '../../errors.server';


export const middleware = [requireUser];

export const loader = siteErrors(async ({context, params, url}: Route.LoaderArgs) => {
	const {backend, user} = context.get(siteContext);
	const {pathname, search} = url;
	const collection = await backend.collections.getCollection({id: params.collectionId, path: `${pathname}${search}`});
	if (collection.ownerId !== user?.id) {
		// Express showed the path within its /collection router
		throw new PermissionDeniedError('You do not have permission to edit/delete this collection', {path: pathname.slice('/collection'.length)});
	}
	return {collection};
});

export default function EditCollection({loaderData}: Route.ComponentProps) {
	return <UserCollectionForm collection={loaderData.collection}/>;
}
