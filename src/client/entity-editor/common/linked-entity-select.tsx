import LinkedEntity from './linked-entity';
import {OptionProps} from 'react-select/src/components/Option';
import React from 'react';


const LinkedEntitySelect = (props:OptionProps<any, any>) => {
	const styles = props.getStyles('option', props);
	const showEntityType = Boolean((props.selectProps as {showEntityType?: boolean})?.showEntityType);
	return (
		<LinkedEntity
			{...(props.innerProps)}
			className="react-select__option"
			data={props.data}
			showEntityType={showEntityType}
			style={styles}
		/>
	);
};

export default LinkedEntitySelect;
