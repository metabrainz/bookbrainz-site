import * as bootstrap from 'react-bootstrap';
import {type WithTranslation, withTranslation} from 'react-i18next';
import {faExclamationTriangle, faTimesCircle, faTrashAlt} from '@fortawesome/free-solid-svg-icons';
import {FontAwesomeIcon} from '@fortawesome/react-fontawesome';
import React from 'react';
import request from 'superagent';


const {Alert, Button, Modal} = bootstrap;

type Props = {
	collection: {id: string, name: string},
	isDelete?: boolean,
	onCloseModal: () => void,
	show: boolean,
	userId: number
};

type State = {
	error: string | null
};

class DeleteOrRemoveCollaborationModal extends React.Component<Props & WithTranslation, State> {
	static defaultProps = {
		isDelete: true
	};

	constructor(props: Props & WithTranslation) {
		super(props);
		this.state = {
			error: null
		};

		this.handleSubmit = this.handleSubmit.bind(this);
	}

	postUrl = '';

	postData: {collaboratorIds?: number[]} = {};

	async handleSubmit() {
		const {t: translate} = this.props;
		try {
			await request.post(this.postUrl).send(this.postData);
			window.location.href = `/editor/${this.props.userId}/collections`;
		}
		catch (err) {
			const error = err instanceof Error ? err.message : err;
			// eslint-disable-next-line no-console
			console.error('Failed to submit:', error);
			this.setState({
				error: translate('common.error')
			});
		}
	}

	render() {
		const {collection, t: translate} = this.props;
		// eslint-disable-next-line one-var
		let modalBody, modalTitle, submitButton;
		if (this.props.isDelete) {
			this.postUrl = `/collection/${collection.id}/delete/handler`;
			this.postData = {};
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
				<Button variant="danger" onClick={this.handleSubmit}>
					<FontAwesomeIcon icon={faTrashAlt}/>&nbsp;{translate('common.button.delete')}
				</Button>
			);
		}
		else {
			// loggedInUser must be collaborator here
			this.postUrl = `/collection/${collection.id}/collaborator/remove`;
			this.postData = {collaboratorIds: [this.props.userId]};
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
				<Button variant="warning" onClick={this.handleSubmit}>
					<FontAwesomeIcon icon={faTimesCircle}/>&nbsp;{translate('pages.collection.stopCollaboration')}
				</Button>
			);
		}

		let errorComponent = null;
		if (this.state.error) {
			errorComponent =
				<Alert variant="danger">{this.state.error}</Alert>;
		}

		return (
			<Modal
				show={this.props.show}
				onHide={this.props.onCloseModal}
			>
				<Modal.Header closeButton>
					<Modal.Title>{modalTitle}</Modal.Title>
				</Modal.Header>
				<Modal.Body>
					{modalBody}
					{errorComponent}
				</Modal.Body>
				<Modal.Footer>
					<Button variant="info" onClick={this.props.onCloseModal}>
						{translate('common.button.cancel')}
					</Button>
					{submitButton}
				</Modal.Footer>
			</Modal>
		);
	}
}

export default withTranslation()(DeleteOrRemoveCollaborationModal);
