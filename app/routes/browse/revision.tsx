import {BadRequestError, NotFoundError} from '../../../src/common/helpers/error';
import React from 'react';
import RevisionPage from '../../../src/client/components/pages/revision';
import type {Route} from './+types/revision';
import {siteContext} from '../../context';
import {siteErrors} from '../../errors.server';


export const loader = siteErrors(async ({context, params, url}: Route.LoaderArgs) => {
	const {backend, user} = context.get(siteContext);
	const {pathname, search} = url;
	const originalUrl = `${pathname}${search}`;
	const id = Number(params.id);
	if (!Number.isInteger(id) || id <= 0) {
		throw new BadRequestError(`Invalid revision id: ${params.id}`, {originalUrl});
	}
	const data = await backend.revisions.getRevision({id});
	if (!data) {
		throw new NotFoundError(`Revision #${id} not found`, {originalUrl});
	}
	return {...data, user};
});

export default function Revision({loaderData}: Route.ComponentProps) {
	return <RevisionPage {...loaderData}/>;
}
