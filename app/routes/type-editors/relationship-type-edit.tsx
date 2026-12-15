import {requirePrivilege, requireUser} from '../../auth.server';
import {PrivilegeType} from '../../../src/common/helpers/privileges-utils';
import React from 'react';
import RelationshipTypeEditor from '../../../src/client/components/forms/type-editor/relationship-type';
import type {Route} from './+types/relationship-type-edit';
import {siteContext} from '../../context';
import {siteErrors} from '../../errors.server';


export const middleware = [requireUser];

export const loader = siteErrors(({context, params, url}: Route.LoaderArgs) => {
	requirePrivilege(PrivilegeType.RELATIONSHIP_TYPE_EDITOR, {context, url});
	return context.get(siteContext).backend.typeEditors.getRelationshipTypeEditData({id: params.id, path: url.pathname});
});

export default function RelationshipTypeEditorRoute({loaderData}: Route.ComponentProps) {
	return <RelationshipTypeEditor {...loaderData}/>;
}
