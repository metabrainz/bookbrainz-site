import React from 'react';
import UserCollectionForm from '../../../src/client/components/forms/userCollection';
import {requireUser} from '../../auth.server';


export const middleware = [requireUser];

export default function CreateCollection() {
	return <UserCollectionForm/>;
}
