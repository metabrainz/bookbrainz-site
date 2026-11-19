
import * as bootstrap from 'react-bootstrap';
import React, {useCallback, useState} from 'react';
import {faExclamationTriangle, faTimesCircle, faTrashAlt} from '@fortawesome/free-solid-svg-icons';
import {FontAwesomeIcon} from '@fortawesome/react-fontawesome';
import request from 'superagent';
import {useTranslation} from 'react-i18next';


const {Alert, Button, Modal} = bootstrap;

type Props = {
	collection: {id: string, name: string},
	isDelete?: boolean,
	onCloseModal: () => void,
	show: boolean,
	userId: number
};

export default function DeleteOrRemoveCollaborationModal({collection, isDelete = true, onCloseModal, show, userId}: Props) {
	const {t: translate} = useTranslation();
	const [error, setError] = useState<string | null>(null);

	// loggedInUser must be collaborator when the collaboration is removed
	const postUrl = isDelete ? `/collection/${collection.id}/delete/handler` : `/collection/${collection.id}/collaborator/remove`;
	const postData = isDelete ? {} : {collaboratorIds: [userId]};

	const handleSubmit = useCallback(async () => {
		try {
			await request.post(postUrl).send(postData);
			window.location.href = `/editor/${userId}/collections`;
		}
		catch (err) {
			// eslint-disable-next-line no-console
			console.error('Failed to submit:', err instanceof Error ? err.message : err);
			setError(translate('common.error'));
		}
	}, [postData, postUrl, translate, userId]);

	let modalBody;
	let modalTitle;
	let submitButton;
	if (isDelete) {
		modalTitle = translate('common.confirmDeletion');
		modalBody = (
			<Alert variant="danger">
				<h4>
					<FontAwesomeIcon icon={faExclamationTriangle}/>&nbsp;
					{translate('pages.collection.deleteNotice', {name: collection.name})}
				</h4>
				<p>
					{translate('pages.collection.deleteWarning')} <br/>
					{translate('pages.collection.deleteUndoWarning')}
				</p>
			</Alert>
		);
		submitButton = (
			<Button variant="danger" onClick={handleSubmit}>
				<FontAwesomeIcon icon={faTrashAlt}/>&nbsp;{translate('common.button.delete')}
			</Button>
		);
	}
	else {
		modalTitle = translate('pages.collection.stopCollaborationTooltip');
		modalBody = (
			<Alert variant="warning">
				<h4>
					<FontAwesomeIcon icon={faExclamationTriangle}/>&nbsp;
					{translate('pages.collection.stopCollaborationNotice', {name: collection.name})}
				</h4>
				<p>
					{translate('pages.collection.stopCollaborationWarning')}
				</p>
			</Alert>
		);
		submitButton = (
			<Button variant="warning" onClick={handleSubmit}>
				<FontAwesomeIcon icon={faTimesCircle}/>&nbsp;{translate('pages.collection.stopCollaboration')}
			</Button>
		);
	}

	return (
		<Modal
			show={show}
			onHide={onCloseModal}
		>
			<Modal.Header closeButton>
				<Modal.Title>{modalTitle}</Modal.Title>
			</Modal.Header>
			<Modal.Body>
				{modalBody}
				{error && <Alert variant="danger">{error}</Alert>}
			</Modal.Body>
			<Modal.Footer>
				<Button variant="info" onClick={onCloseModal}>
					{translate('common.button.cancel')}
				</Button>
				{submitButton}
			</Modal.Footer>
		</Modal>
	);
}
