import * as React from 'react';
import {camelCase as _camelCase} from 'lodash';
import {useTranslation} from 'react-i18next';


type EntityTypeBadgeProps = {
	entityType?: string | null
};

/**
 * Renders a translated Bootstrap badge identifying an entity's type.
 *
 * @param {EntityTypeBadgeProps} props - Component props.
 * @returns {React.ReactElement | null} The badge element, or null when no entityType is provided.
 */
function EntityTypeBadge({entityType = null}: EntityTypeBadgeProps) {
	const {t: translate} = useTranslation();
	if (!entityType) {
		return null;
	}
	return (
		<span className="badge badge-light border text-secondary entity-type-badge margin-right-0-3">
			{translate(`common.entityType.${_camelCase(entityType)}`)}
		</span>
	);
}

EntityTypeBadge.displayName = 'EntityTypeBadge';

export default EntityTypeBadge;
