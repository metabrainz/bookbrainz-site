import * as Bootstrap from 'react-bootstrap';
import {CreateEntityModalProps, State} from '../interface/type';
import {camelCase, upperFirst} from 'lodash';
import {getEntitySection, getValidator} from '../../entity-editor/helpers';
import EntityModalBody from './entity-modal-body';
import React from 'react';
import {filterIdentifierTypesByEntityType} from '../../../common/helpers/utils';
import {useSelector} from 'react-redux';
import {useTranslation} from 'react-i18next';


const {Modal} = Bootstrap;
export default function CreateEntityModal({show, handleClose, handleSubmit, type, ...rest}:CreateEntityModalProps) {
	const {t: translate} = useTranslation();
	const submitting = useSelector((state:State) => show && state.getIn(['submissionSection', 'submitted']) === true);
	const onSubmit = React.useCallback((event: React.FormEvent) => {
		event.preventDefault();
		event.stopPropagation();
		if (show && !submitting) {
			handleSubmit(handleClose);
		}
	}, [show, submitting, handleSubmit, handleClose]);
	const heading = translate('entityEditor.unifiedForm.addEntityHeading', {entityType: translate(`common.entityType.${camelCase(type)}`)});
	const EntitySection = getEntitySection(type);
	const validate = getValidator(type);
	const {allIdentifierTypes} = rest;
	const entityIdentifierTypes = filterIdentifierTypesByEntityType(allIdentifierTypes, upperFirst(type));
	return (
		<Modal backdrop={submitting ? 'static' : true} dialogClassName="uf-dialog" keyboard={!submitting} show={show} onHide={handleClose}>
			<Modal.Header closeButton={!submitting}>
				<Modal.Title>{heading}</Modal.Title>
			</Modal.Header>
			<Modal.Body aria-busy={submitting} inert={submitting}>
				<EntityModalBody
					onModalSubmit={onSubmit} {...rest} entityType={type}
					identifierTypes={entityIdentifierTypes} validate={validate}
				>
					<EntitySection/>
				</EntityModalBody>
			</Modal.Body>

		</Modal>
	);
}
