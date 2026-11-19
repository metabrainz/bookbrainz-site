/*
 * Copyright (C) 2020 Prabal Singh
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
import React, {useCallback, useState} from 'react';
import {camelCase, trim, uniqBy} from 'lodash';
import {faPlus, faSave, faTimes, faTrashAlt} from '@fortawesome/free-solid-svg-icons';
import type {CollectionDetail} from '../../../common/types/collection';
import DeleteOrRemoveCollaborationModal from '../pages/parts/delete-or-remove-collaboration-modal';
import EntitySearchFieldOption from '../../entity-editor/common/entity-search-field-option';
import {FontAwesomeIcon} from '@fortawesome/react-fontawesome';
import ReactSelect from 'react-select';
import classNames from 'classnames';
import request from 'superagent';
import {useTranslation} from 'react-i18next';


const {Alert, Button, Col, Form, Row} = bootstrap;

type Option = {label: string, name: string};
type Collaborator = Record<string, unknown>;

type Props = {
	collection?: CollectionDetail
};

const emptyCollection: CollectionDetail = {
	collaborators: [],
	description: '',
	entityType: null,
	id: null,
	items: [],
	name: null,
	ownerId: null,
	public: false
};

const blankCollaborator: Collaborator = {id: null, name: ''};

function getOptionLabel(option: Option) {
	return option.label;
}

function getOptionValue(option: Option) {
	return option.name;
}

function getPrivacyLabel(option: Option) {
	return option.label || option.name;
}

export default function UserCollectionForm({collection = emptyCollection}: Props) {
	const {t: translate} = useTranslation();

	const privacyOptions: Option[] = [
		{label: translate('common.private'), name: 'Private'},
		{label: translate('common.public'), name: 'Public'}
	];
	const entityTypeOptions: Option[] = ['Author', 'Work', 'Series', 'Edition', 'Edition-Group', 'Publisher'].map((entity) => ({
		label: translate(`common.entityType.${camelCase(entity)}`),
		name: entity
	}));
	const initialPrivacy = collection.name && !collection.public ? 'Private' : 'Public';

	const [name, setName] = useState(collection.name ?? '');
	const [description, setDescription] = useState(collection.description);
	const [entityType, setEntityType] = useState<Option | null>(
		entityTypeOptions.find((option) => option.name === collection.entityType) ?? null
	);
	const [privacy, setPrivacy] = useState<Option | null>(
		privacyOptions.find((option) => option.name === initialPrivacy) ?? null
	);
	const [collaborators, setCollaborators] = useState<Collaborator[]>(
		collection.collaborators.length ? collection.collaborators : [blankCollaborator]
	);
	const [errorText, setErrorText] = useState<string | null>(null);
	const [showModal, setShowModal] = useState(false);

	const handleNameChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
		setName(event.target.value);
	}, []);

	const handleDescriptionChange = useCallback((event: React.ChangeEvent<HTMLTextAreaElement>) => {
		setDescription(event.target.value);
	}, []);

	const handleAddCollaborator = useCallback(() => {
		setCollaborators((previous) => [...previous, blankCollaborator]);
	}, []);

	const handleRemoveCollaborator = useCallback((index: number) => {
		setCollaborators((previous) => {
			const remaining = previous.filter((_collaborator, position) => position !== index);
			return remaining.length ? remaining : [blankCollaborator];
		});
	}, []);

	const handleChangeCollaborator = useCallback((newCollaborator: Collaborator | Collaborator[] | null, index: number) => {
		const collaborator = newCollaborator && !Array.isArray(newCollaborator) ? newCollaborator : blankCollaborator;
		setCollaborators((previous) => previous.map((item, position) => (position === index ? collaborator : item)));
	}, []);

	const handleShowModal = useCallback(() => {
		setShowModal(true);
	}, []);

	const handleCloseModal = useCallback(() => {
		setShowModal(false);
	}, []);

	const handleSubmit = useCallback((event: React.FormEvent) => {
		event.preventDefault();
		if (!trim(name).length || !entityType) {
			setErrorText(translate('pages.collection.incompleteFormError'));
			return;
		}
		const data = {
			collaborators: uniqBy(collaborators.filter(collaborator => collaborator && collaborator.id !== null), 'id'),
			description,
			entityType: entityType.name,
			name: trim(name),
			privacy: privacy?.name
		};

		const submissionURL = collection.id ? `/collection/${collection.id}/edit/handler` : '/collection/create/handler';
		request.post(submissionURL)
			.send(data)
			.then((res) => {
				window.location.href = `/collection/${res.body.id}`;
			}, () => {
				setErrorText(translate('common.error'));
			});
	}, [collaborators, collection.id, description, entityType, name, privacy, translate]);

	const errorAlertClass = classNames('text-center', 'margin-top-1', {'d-none': !errorText});
	const submitLabel = collection.name ?
		translate('pages.collection.updateCollection') :
		translate('pages.collection.createCollection');
	const canEditType = collection.items.length === 0;

	/* eslint-disable react/jsx-no-bind */
	return (
		<div>
			<h1>{translate('pages.collection.createHeading')}</h1>
			<DeleteOrRemoveCollaborationModal
				collection={{id: collection.id ?? '', name: collection.name ?? ''}}
				show={showModal}
				userId={collection.ownerId ?? 0}
				onCloseModal={handleCloseModal}
			/>
			<div>
				<Col
					id="collectionForm"
					lg={{offset: 2, span: 8}}
				>
					<form
						className="padding-sides-0"
						onSubmit={handleSubmit}
					>
						<Form.Group>
							<Form.Label>{translate('common.name')}</Form.Label>
							<Form.Control
								type="text"
								value={name}
								onChange={handleNameChange}
							/>
						</Form.Group>
						<Form.Group>
							<Form.Label>{translate('common.description')}</Form.Label>
							<Form.Control
								as="textarea"
								value={description}
								onChange={handleDescriptionChange}
							/>
						</Form.Group>
						<Form.Group>
							<Form.Label>{translate('common.entityTypeLabel')}</Form.Label>
							<ReactSelect
								classNamePrefix="react-select"
								getOptionLabel={getOptionLabel}
								getOptionValue={getOptionValue}
								instanceId="title"
								isDisabled={!canEditType}
								options={entityTypeOptions}
								placeholder={translate('pages.collection.selectTypePlaceholder')}
								value={entityType}
								onChange={setEntityType}
							/>
						</Form.Group>
						<Form.Group>
							<Form.Label>{translate('common.privacy')}</Form.Label>
							<ReactSelect
								classNamePrefix="react-select"
								getOptionLabel={getPrivacyLabel}
								getOptionValue={getOptionValue}
								instanceId="Privacy"
								options={privacyOptions}
								placeholder={translate('pages.collection.selectPrivacyPlaceholder')}
								value={privacy}
								onChange={setPrivacy}
							/>
						</Form.Group>
						<h3><b>{translate('common.collaborator_other')}</b></h3>
						<Row className="margin-bottom-2">
							<Col className="margin-top-d5" md={6}>
								<p className="text-muted">
									{translate('pages.collection.collaboratorsDescription')}
								</p>
							</Col>
							<Col className="margin-top-d5" md={6}>
								<Button
									block
									type="button"
									variant="primary"
									onClick={handleAddCollaborator}
								>
									<FontAwesomeIcon icon={faPlus}/>
									&nbsp;{translate('pages.collection.addAnotherCollaborator')}
								</Button>
							</Col>
						</Row>
						{
							collaborators.map((collaborator, index) => {
								const buttonAfter = (
									<Button
										size="sm"
										type="button"
										variant="danger"
										onClick={() => handleRemoveCollaborator(index)}
									>
										<FontAwesomeIcon icon={faTimes}/>&nbsp;{translate('common.button.remove')}
									</Button>
								);
								return (
									// eslint-disable-next-line react/no-array-index-key
									<div key={`${String(collaborator.id)}-${index}`}>
										<EntitySearchFieldOption
											buttonAfter={buttonAfter}
											instanceId="collaboratorSearchField"
											label={translate('pages.collection.selectCollaboratorLabel')}
											name="editor"
											type="editor"
											value={collaborator}
											onChange={(newCollaborator: Collaborator | Collaborator[] | null) => {
												handleChangeCollaborator(newCollaborator, index);
											}}
										/>
									</div>
								);
							})
						}
						<hr/>
						<div className={errorAlertClass}>
							<Alert variant="danger">{translate('common.errorLabel')} {errorText}</Alert>
						</div>
						<Row className="margin-bottom-2">
							<Col className="margin-top-d5" md={6}>
								<Button
									block
									type="submit"
									variant="success"
								>
									<FontAwesomeIcon icon={faSave}/>&nbsp;{submitLabel}
								</Button>
							</Col>
							{
								collection.id ?
									<Col className="margin-top-d5" md={6}>
										<Button
											block
											type="button"
											variant="danger"
											onClick={handleShowModal}
										>
											<FontAwesomeIcon icon={faTrashAlt}/>
											&nbsp;{translate('pages.collection.deleteCollection')}
										</Button>
									</Col> : null
							}
						</Row>
					</form>
				</Col>
			</div>
		</div>

	);
}
