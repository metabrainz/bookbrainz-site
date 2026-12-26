/*
 * Copyright (C) 2018  Ben Ockmore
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

import * as React from 'react';

import type {Attribute, RelationshipType, Entity as _Entity} from './types';
import {getEntityLink, sanitize} from '../../../common/helpers/utils';
import Entity from '../common/entity';
import {FontAwesomeIcon} from '@fortawesome/react-fontawesome';
import RelationshipAttribute from './relationship-attribute';
import _ from 'lodash';
import {faQuestionCircle} from '@fortawesome/free-solid-svg-icons';
import {useTranslation} from 'react-i18next';


function getEntityObjectForDisplay(entity: _Entity, makeLink: boolean, translate: any) {
	const link = makeLink && entity.bbid &&
		getEntityLink({bbid: entity.bbid, type: entity.type});
	let disambiguation = _.get(entity, ['disambiguation']);
	if (_.has(disambiguation, 'comment')) {
		disambiguation = disambiguation.comment;
	}
	return {
		disambiguation,
		link,
		text: _.get(entity, ['defaultAlias', 'name']),
		type: entity.type,
		unnamedText: entity.bbid ? translate('common.unnamed') : translate('entityEditor.relationship.newEntity')
	};
}

type Relationship = {
	link: boolean, // eslint-disable-line react/require-default-props
	contextEntity: _Entity | null | undefined, // eslint-disable-line react/require-default-props
	sourceEntity: _Entity,
	targetEntity: _Entity,
	attributes?: Array<Attribute>,
	showAttributes?: boolean,
	relationshipType: RelationshipType
};
export {Relationship as RelationshipType};
type RelationshipProps = Relationship & {
	Parent?: React.FunctionComponent<any>,
	showDescriptionToggle?: boolean
};


function Relationship({Parent = React.Fragment, showDescriptionToggle = false, ...props}: RelationshipProps) {
	const {
		contextEntity, link, relationshipType, sourceEntity, attributes = [],
		showAttributes = false, targetEntity, ...rest
	} = props;
	const {t: translate} = useTranslation();
	const [showDescription, setShowDescription] = React.useState(false);
	const descriptionId = React.useId();
	const {depth, description, linkPhrase, reverseLinkPhrase} = relationshipType;

	const reversed = contextEntity &&
		(_.get(contextEntity, 'bbid') === _.get(targetEntity, 'bbid'));

	const sourceObject = getEntityObjectForDisplay(
		reversed ? targetEntity : sourceEntity, link, translate
	);
	const targetObject = getEntityObjectForDisplay(
		reversed ? sourceEntity : targetEntity, link, translate
	);

	const usedLinkPhrase = reversed ? reverseLinkPhrase : linkPhrase;

	// If there is a depth structure, indent accordingly by setting a margin on the left
	let indentationClass = '';
	if (typeof depth !== 'undefined') {
		indentationClass = `margin-left-d${8 * depth}`;
	}

	const canToggleDescription = showDescriptionToggle && Boolean(description);
	const toggleLabel = showDescription ?
		translate('entityEditor.relationship.hideDescription') :
		translate('entityEditor.relationship.showDescription');

	const handleToggleDescription = React.useCallback(() => {
		setShowDescription((prev) => !prev);
	}, []);

	/* eslint-disable react/no-danger */
	// We are disabling this rule because we are already sanitizing the html here
	return (
		<Parent {...rest}>
			<div className={indentationClass}>
				{depth > 0 && <div className="hierarchy-arrow"/>}
				<Entity {...sourceObject}/>
				{` ${usedLinkPhrase} `}
				<Entity {...targetObject}/>
				{' '}
				<RelationshipAttribute attributes={attributes} showAttributes={showAttributes}/>
				{canToggleDescription && (
					<button
						aria-controls={descriptionId}
						aria-expanded={showDescription}
						aria-label={toggleLabel}
						className="btn btn-link relationship-help-toggle text-muted"
						title={toggleLabel}
						type="button"
						onClick={handleToggleDescription}
					>
						<FontAwesomeIcon icon={faQuestionCircle}/>
					</button>
				)}
				{canToggleDescription && showDescription && (
					<div
						className="relationship-description text-muted small margin-top-d5"
						id={descriptionId}
					>
						<span dangerouslySetInnerHTML={{__html: sanitize(description)}}/>
					</div>
				)}
			</div>
		</Parent>
	);
	/* eslint-enable react/no-danger */
}
Relationship.displayName = 'Relationship';
export default Relationship;
