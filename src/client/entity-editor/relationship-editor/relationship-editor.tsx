/*
 * Copyright (C) 2018  Ben Ockmore
 *				 2021  Akash Gupta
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

import {
	Button,
	Col,
	Container,
	Form,
	Modal,
	ProgressBar,
	Row
} from 'react-bootstrap';
import type {
	Entity,
	EntityType,
	RelationshipDirection,
	RelationshipType,
	RelationshipWithLabel,
	Attribute as _Attribute,
	Relationship as _Relationship
} from './types';
import {faExternalLinkAlt, faPlus, faTimes} from '@fortawesome/free-solid-svg-icons';
import {getEntityLink, sanitize} from '../../../common/helpers/utils';
import {getInitAttribute, setAttribute} from './helper';

import EntitySearchFieldOption from '../common/entity-search-field-option';
import {FontAwesomeIcon} from '@fortawesome/react-fontawesome';
import {NumberAttribute} from './attributes';
import ReactSelect from 'react-select';
import {RecentlyUsed} from '../../unified-form/common/recently-used';
import RelationshipSelect from './relationship-select';
import _ from 'lodash';
import {withTranslation} from 'react-i18next';


function isValidRelationship(relationship: _Relationship) {
	const {relationshipType, sourceEntity, targetEntity} = relationship;

	return (
		relationshipType.deprecated !== true &&
		(relationshipType.sourceEntityType === sourceEntity.type) &&
		(relationshipType.targetEntityType === targetEntity.type)
	);
}

function isBaseEntityMatch(candidate: Entity | null | undefined, baseEntity: Entity): boolean {
	if (!candidate || candidate.isPlaceholder) {
		return false;
	}
	if (candidate === baseEntity) {
		return true;
	}
	if (typeof baseEntity.bbid !== 'undefined') {
		return candidate.bbid === baseEntity.bbid;
	}
	return typeof candidate.bbid === 'undefined';
}

function getRelationshipDirection(
	relationship: _Relationship,
	baseEntity: Entity
): RelationshipDirection {
	return isBaseEntityMatch(relationship.sourceEntity, baseEntity) ? 'forward' : 'reverse';
}

function getExpectedOtherEntityType(
	relationshipType: RelationshipType,
	direction: RelationshipDirection
): EntityType {
	return direction === 'forward' ?
		relationshipType.targetEntityType :
		relationshipType.sourceEntityType;
}

function createPlaceholderEntity(entityType: EntityType): Entity {
	return {
		defaultAlias: {
			name: ''
		},
		isPlaceholder: true,
		type: entityType
	};
}

function filterSeriesRelationshipTypes(
	relationshipTypes: Array<RelationshipType>,
	baseEntity: Entity
): Array<RelationshipType> {
	if (baseEntity.type === 'Series') {
		// When the base entity is Series, remove relationship type 70 - 74.
		// These relationships are managed via the series editor rather than the relationship modal.
		return relationshipTypes.filter(
			(relationshipType) => !(relationshipType.id > 69 && relationshipType.id < 75)
		);
	}
	return relationshipTypes;
}

function getValidOtherEntityTypes(
	relTypes: Array<RelationshipType>,
	baseEntity: Entity
) {
	const relationshipTypes = filterSeriesRelationshipTypes(relTypes, baseEntity);
	const validEntityTypes = relationshipTypes.map((relationshipType) => {
		if (relationshipType.deprecated === true) {
			return null;
		}
		if (relationshipType.sourceEntityType === baseEntity.type) {
			return relationshipType.targetEntityType;
		}
		if (relationshipType.targetEntityType === baseEntity.type) {
			return relationshipType.sourceEntityType;
		}
		return null;
	});

	return _.uniq(_.compact(validEntityTypes)).sort();
}

export function generateRelationshipSelection(
	relationshipTypes: Array<RelationshipType>,
	entityA: Entity,
	entityB?: Entity | null
): Array<RelationshipWithLabel> {
	const availableRelationshipTypes = filterSeriesRelationshipTypes(relationshipTypes, entityA);
	const targetCandidates: Array<Entity> = entityB && entityB.type ?
		[entityB] :
		getValidOtherEntityTypes(availableRelationshipTypes, entityA).map(createPlaceholderEntity);

	const candidateRelationships = targetCandidates.flatMap((otherEntity) => {
		const forwardRelationships = availableRelationshipTypes.map(
			(relationshipType) => ({
				label: relationshipType.linkPhrase,
				relationshipType,
				sourceEntity: entityA,
				targetEntity: otherEntity
			})
		);
		const reverseRelationships = availableRelationshipTypes.map(
			(relationshipType) => ({
				label: relationshipType.linkPhrase,
				relationshipType,
				sourceEntity: otherEntity,
				targetEntity: entityA
			})
		);

		return [
			...forwardRelationships,
			...reverseRelationships
		];
	});

	const validRels = candidateRelationships.filter(isValidRelationship);
	if (!validRels.length) {
		return validRels;
	}
	// Sort by childOrder then group by parentId
	const sortedRelationships = _.sortBy(validRels, [
		'relationshipType.childOrder',
		'relationshipType.id'
	]);
	// Build a lookup map of relationships by parentId for faster recursion
	const childrenLookup = _.groupBy(sortedRelationships, 'relationshipType.parentId');

	const relationshipSelection: Array<RelationshipWithLabel> = [];

	// recursively build relationship tree using depth prop without mutating input relationshipTypes
	const buildLevel = (parentId: number | null, depth: number) => {
		const children = childrenLookup[String(parentId)] || [];

		children.forEach(rel => {
			relationshipSelection.push({
				...rel,
				relationshipType: {
					...rel.relationshipType,
					depth
				}
			});

			// Recurse down one level
			buildLevel(rel.relationshipType.id, depth + 1);
		});
	};

	// Start building the tree with root rels (parentId = null)
	buildLevel(null, 0);

	return relationshipSelection;
}

type EntitySearchResult = {
	text: string,
	id: string,
	value: string | number,
	disambiguation?: string | null,
	type: EntityType
};

type RelationshipModalProps = {
	relationshipTypes: Array<RelationshipType>,
	baseEntity: Entity,
	initRelationship: _Relationship | null | undefined,
	languageOptions: Array<{label: string, value: number}>,
	onCancel?: () => unknown,
	onClose?: () => unknown,
	onAdd?: (_Relationship) => unknown,
	// eslint-disable-next-line id-length
	t: any
};


type RelationshipModalState = {
	attributeSetId: number | null,
	isAdded: boolean,
	isRemoved: boolean,
	relationshipDirection?: RelationshipDirection | null,
	relationshipType?: RelationshipType | null | undefined,
	relationship?: _Relationship | null | undefined,
	targetEntity?: EntitySearchResult | null | undefined,
	attributePosition?: _Attribute,
	attributeNumber?: _Attribute
	attributes?: _Attribute[]
};

function getInitState(
	baseEntity: Entity, initRelationship: _Relationship | null | undefined
): RelationshipModalState {
	if (_.isNull(initRelationship) || typeof initRelationship === 'undefined') {
		return {
			attributeNumber: {attributeType: 2, value: {textValue: null}},
			attributePosition: {attributeType: 1, value: {textValue: null}},
			attributeSetId: null,
			attributes: [],
			isAdded: true,
			isRemoved: false,
			relationship: null,
			relationshipDirection: null,
			relationshipType: null,
			targetEntity: null
		};
	}

	const sourceEntity = _.get(initRelationship, ['sourceEntity']);
	const targetEntity = _.get(initRelationship, ['targetEntity']);

	const baseEntityBBID = _.get(baseEntity, ['bbid']);
	const sourceEntityBBID = _.get(sourceEntity, ['bbid']);

	const isForward = baseEntityBBID === sourceEntityBBID;
	const [otherEntity, thisEntity] = isForward ?
		[targetEntity, sourceEntity] : [sourceEntity, targetEntity];

	/* If one of the entities is being created,
	update that new entity's name to replace "New Entity" */
	if (typeof baseEntityBBID === 'undefined') {
		const defaultAliasPath = ['defaultAlias', 'name'];
		const thisEntityName = _.get(thisEntity, defaultAliasPath);
		const baseEntityName = _.get(baseEntity, defaultAliasPath);
		if (thisEntityName !== baseEntityName) {
			_.set(thisEntity, defaultAliasPath, baseEntityName);
		}
	}
	const attributes = _.get(initRelationship, ['attributes']);
	const attributePosition = getInitAttribute(attributes, 1);
	const attributeNumber = getInitAttribute(attributes, 2);

	const searchFormatOtherEntity = otherEntity && {
		id: _.get(otherEntity, ['bbid']),
		text: _.get(
			otherEntity, ['defaultAlias', 'name'], '(unnamed)'
		),
		type: _.get(otherEntity, ['type']),
		value: _.get(otherEntity, ['bbid'])
	};

	return {
		attributeNumber,
		attributePosition,
		attributeSetId: _.get(initRelationship, ['attributeSetId']),
		attributes,
		isAdded: true,
		isRemoved: false,
		relationship: initRelationship,
		relationshipDirection: isForward ? 'forward' : 'reverse',
		relationshipType: _.get(initRelationship, ['relationshipType']),
		targetEntity: searchFormatOtherEntity
	};
}

function buildRelationshipWithTarget(
	relationshipType: RelationshipType,
	direction: RelationshipDirection,
	baseEntity: Entity,
	targetEntity: EntitySearchResult | null | undefined
): RelationshipWithLabel {
	const otherEntity: Entity = targetEntity ? {
		bbid: targetEntity.id,
		defaultAlias: {
			name: targetEntity.text
		},
		disambiguation: targetEntity.disambiguation,
		type: targetEntity.type
	} : createPlaceholderEntity(getExpectedOtherEntityType(relationshipType, direction));

	return {
		label: relationshipType.linkPhrase,
		relationshipType,
		sourceEntity: direction === 'forward' ? baseEntity : otherEntity,
		targetEntity: direction === 'forward' ? otherEntity : baseEntity
	};
}

// Disable valid-jsdoc because eslint is looking for a "value" parameter
/* eslint-disable valid-jsdoc */
/**
 * This is a simple React component. No Redux connection. Renders a modal
 * containing a form with two fields (entity and relationship) and two buttons
 * (cancel and add), allowing new relationships to be set up and added to the
 * entity editor.
 *
 * @param {Object} props - The properties passed to the component.
 * @param {Entity} props.baseEntity - The entity currently being edited in the
 *        entity editor
 * @param {?_Relationship} props.initRelationship - The relationship being
 *        edited, if not creating a new relationship.
 * @param {Array} props.languageOptions - The list of possible languages for an
 *        entity.
 * @param {Array<RelationshipType>} props.relationshipTypes - All the possible
 *        relationship types for any pair of entities.
 * @param {Function} props.onCancel - A function to be called when the cancel
 *        button is clicked.
 * @param {Function} props.onClose - A function to be called when the modal is
 *        closed.
 * @param {Function} props.onAdd - A function to be called when the add button
 *        is clicked.
 */
/* eslint-enable valid-jsdoc */
class RelationshipModal
	extends React.Component<RelationshipModalProps, RelationshipModalState> {
	static defaultProps = {
		onAdd: null,
		onCancel: null,
		onClose: null
	};

	constructor(props: RelationshipModalProps) {
		super(props);

		this.state = getInitState(props.baseEntity, props.initRelationship);
	}

	handleEntityChange = (value: EntitySearchResult | null) => {
		if (value) {
			RecentlyUsed.addItemToRecentlyUsed(value);
		}

		const {relationshipDirection, relationshipType} = this.state;
		if (relationshipType && relationshipDirection) {
			const expectedOtherType = getExpectedOtherEntityType(
				relationshipType, relationshipDirection
			);
			const isCompatible = !value || value.type === expectedOtherType;
			if (isCompatible) {
				this.setState({
					relationship: buildRelationshipWithTarget(
						relationshipType,
						relationshipDirection,
						this.props.baseEntity,
						value
					),
					targetEntity: value
				});
				return;
			}
		}

		this.setState({
			attributeNumber: {attributeType: 2, value: {textValue: null}},
			attributePosition: {attributeType: 1, value: {textValue: null}},
			attributes: [],
			relationship: null,
			relationshipDirection: null,
			relationshipType: null,
			targetEntity: value
		});
	};

	handleRelationshipTypeChange = (value: _Relationship | null) => {
		if (!value) {
			this.setState({
				attributeNumber: {attributeType: 2, value: {textValue: null}},
				attributePosition: {attributeType: 1, value: {textValue: null}},
				attributes: [],
				relationship: null,
				relationshipDirection: null,
				relationshipType: null
			});
			return;
		}

		const direction = getRelationshipDirection(value, this.props.baseEntity);
		const isSameType = this.state.relationshipType?.id === value.relationshipType.id;
		this.setState((prevState) => ({
			attributeNumber: isSameType ?
				prevState.attributeNumber :
				{attributeType: 2, value: {textValue: null}},
			attributePosition: isSameType ?
				prevState.attributePosition :
				{attributeType: 1, value: {textValue: null}},
			attributes: isSameType ? prevState.attributes : [],
			relationship: value,
			relationshipDirection: direction,
			relationshipType: value.relationshipType
		}));
	};

	handleNumberAttributeChange = ({target}) => {
		const value = target.value === '' ? null : target.value;
		const attributeNumber = {
			attributeType: 2,
			value: {textValue: value}
		};
		this.setState({
			attributeNumber
		});
	};

	handleAdd = () => {
		const {onAdd} = this.props;
		if (onAdd && this.state.relationship && this.state.targetEntity) {
			const {relationship} = this.state;
			// Before adding a relationship, set all the attributes state value
			// (ex: number, position etc) to attributes property of the relationship object.
			relationship.attributes = setAttribute(
				this.state,
				this.state.relationshipType?.attributeTypes ?? []
			);
			onAdd(relationship);
		}
	};

	handleKeyPress = (event) => {
		if (event.keyCode === 13) {
			if (this.calculateProgressAmount() === 100) {
				event.preventDefault();
				this.handleAdd();
			}
		}
	};

	calculateProgressAmount() {
		const hasTarget = Boolean(this.state.targetEntity);
		const hasRelationshipType = Boolean(this.state.relationshipType);

		if (hasTarget && hasRelationshipType) {
			return 100;
		}

		if (hasTarget || hasRelationshipType) {
			return 50;
		}

		return 1;
	}

	renderEntitySelect() {
		const {baseEntity, relationshipTypes, t: translate} = this.props;
		const {relationshipDirection, relationshipType, targetEntity} = this.state;
		const allValidTypes = getValidOtherEntityTypes(relationshipTypes, baseEntity);
		if (!allValidTypes.length) {
			return null;
		}
		const expectedOtherType = relationshipType && relationshipDirection ?
			getExpectedOtherEntityType(relationshipType, relationshipDirection) :
			null;
		const types = expectedOtherType ? [expectedOtherType] : allValidTypes;
		const typesForDisplay = types.map(_.startCase);
		const lastType = _.last(typesForDisplay);
		const otherTypes = _.join(typesForDisplay.slice(0, -1), ', ');
		const label = translate('entityEditor.relationshipModal.targetLabelList', {
			types: otherTypes.length ? `${otherTypes} or ${lastType}` : lastType
		});

		const link = targetEntity ? getEntityLink({bbid: targetEntity.id, type: targetEntity.type}) : null;
		const openButton = (
			<Button
				disabled={!targetEntity}
				href={link}
				target="_blank"
				title={translate('common.openNewTab')}
				variant="info"
			>
				<FontAwesomeIcon icon={faExternalLinkAlt}/>
			</Button>
		);
		const bbid = this.props.baseEntity?.bbid;
		// Filter out Series of a different entityType than the current entity.
		// This ensures we don't add an entity of type X to a Series of entityType Y.
		// For Example, a Work cannot be added to an Author Series.
		const filterDifferentTypeSeries = (entity) => (entity.type === 'Series' ? baseEntity.type === entity.entityType : true);
		const additionalFilters = [filterDifferentTypeSeries];
		return (
			<EntitySearchFieldOption
				bbid={bbid}
				buttonAfter={openButton}
				cache={false}
				className="Select"
				filters={additionalFilters}
				instanceId="relationshipEntitySearchField"
				label={label}
				languageOptions={this.props.languageOptions}
				name="entity"
				recentlyUsedEntityType={types}
				showEntityType={allValidTypes.length > 1}
				type={types}
				value={this.state.targetEntity}
				onChange={this.handleEntityChange}
			/>
		);
	}

	getOptionValue = (option) => {
		const direction = getRelationshipDirection(option, this.props.baseEntity);
		return `${option.relationshipType?.id}-${direction}`;
	};

	renderRelationshipSelect() {
		const {baseEntity, relationshipTypes, t: translate} = this.props;

		const otherEntity = this.state.targetEntity ? {
			bbid: _.get(this.state, ['targetEntity', 'id']),
			defaultAlias: {
				name: _.get(this.state, ['targetEntity', 'text'])
			},
			disambiguation: _.get(this.state, ['targetEntity', 'disambiguation']),
			type: _.get(this.state, ['targetEntity', 'type'])
		} : null;

		const relationships:_Relationship[] = generateRelationshipSelection(
			relationshipTypes, baseEntity, otherEntity
		);

		// The attribute types belonging to the relationship type
		const attributeTypes = this.state.relationshipType ? this.state.relationshipType.attributeTypes : null;
		let attributes = [];
		if (attributeTypes) {
			// Name of the attribute type belonging to the relationship type. EX: ['position', 'number]
			attributes = attributeTypes.map(attribute => attribute.name);
		}
		/* eslint-disable react/no-danger */
		// We are disabling this rule because we are already sanitizing the html here
		return (
			<Form.Group>
				<Form.Label>{translate('common.relationship')}</Form.Label>
				<ReactSelect
					isClearable
					classNamePrefix="react-select"
					components={{Option: RelationshipSelect, SingleValue: RelationshipSelect}}
					getOptionValue={this.getOptionValue}
					name="relationshipType"
					options={relationships}
					placeholder={translate('entityEditor.relationshipModal.selectType')}
					value={this.state.relationship}
					onChange={this.handleRelationshipTypeChange}
				/>
				{this.state.relationshipType &&
					<Form.Text muted>
						<span dangerouslySetInnerHTML={{__html: sanitize(this.state.relationshipType.description)}}/>
					</Form.Text>
				}
				{
					attributes.includes('number') ?
						<NumberAttribute
							value={this.state.attributeNumber?.value?.textValue}
							onHandleChange={this.handleNumberAttributeChange}
						/> :
						null
				}
			</Form.Group>
		);
	}

	render() {
		const {onCancel, onClose, baseEntity, t: translate} = this.props;
		const baseEntityTypeForDisplay = translate(`common.entityType.${_.camelCase(baseEntity.type)}`);
		const submitDisabled = this.calculateProgressAmount() < 100;
		const entitySelect = this.renderEntitySelect();

		// If there are no possible relationships for this entity type,
		// display a helpful message instead of empty selects
		if (entitySelect === null) {
			return (
				<Modal show size="lg" onHide={onClose}>
					<Modal.Header>
						<Modal.Title>{translate('entityEditor.shared.addRelationship')}</Modal.Title>
					</Modal.Header>
					<Modal.Body>
						<p>
							<strong>
								{translate('entityEditor.relationshipModal.noRelationshipsPossible', {
									entityType: baseEntityTypeForDisplay
								})}
							</strong>
						</p>
					</Modal.Body>
					<Modal.Footer>
						<Button variant="danger" onClick={onCancel}>{translate('common.button.cancel')}</Button>
					</Modal.Footer>
				</Modal>
			);
		}

		return (
			<Modal show size="lg" onHide={onClose} onKeyUp={this.handleKeyPress}>
				<Modal.Header>
					<Modal.Title>{translate('entityEditor.shared.addRelationship')}</Modal.Title>
				</Modal.Header>
				<Modal.Body>
					<p>
						<strong>
							{translate('entityEditor.relationshipModal.introText', {
								entityType: baseEntityTypeForDisplay
							})}
						</strong>
						{' '}
						{translate('entityEditor.relationshipModal.exampleText')}
					</p>
					<hr/>
					<Row>
						<Col lg={{offset: 1, span: 10}}>
							<div>
								<div>
									{entitySelect}
								</div>
								<div>
									{this.renderRelationshipSelect()}
								</div>
							</div>
						</Col>
					</Row>
				</Modal.Body>
				<Modal.Footer>
					<Container fluid>
						<Row>
							<Col lg={{offset: 1, span: 10}}>
								<ProgressBar
									now={this.calculateProgressAmount()}
									variant="success"
								/>
							</Col>
						</Row>
					</Container>
					<Button variant="danger" onClick={onCancel}>
						<FontAwesomeIcon icon={faTimes}/>
						<span>&nbsp;{translate('common.button.cancel')}</span>
					</Button>
					<Button
						disabled={submitDisabled}
						variant="success"
						onClick={this.handleAdd}
					>
						<FontAwesomeIcon icon={faPlus}/>
						<span>&nbsp;{translate('common.button.add')}</span>
					</Button>
				</Modal.Footer>
			</Modal>
		);
	}
}

export default withTranslation()(RelationshipModal);
