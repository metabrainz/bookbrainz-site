import * as helpers from './helpers';
import {applyMiddleware, compose, createStore} from 'redux';
import {
	extractChildProps,
	extractLayoutProps
} from '../helpers/props';
import Layout from '../containers/layout';
import {Provider} from 'react-redux';
import React from 'react';
import ReduxThunk from 'redux-thunk';
import UnifiedForm from './unified-form';
import createDebounceMiddleware from '../helpers/debounce-middleware';
import {fromJS} from 'immutable';
import {hydrateRoot} from 'react-dom/client';
import {validateForm as validateEditionForm} from '../entity-editor/validators/edition';


const {
	createRootReducer, shouldDevToolsBeInjected
} = helpers;

const KEYSTROKE_DEBOUNCE_TIME = 250;

const propsTarget = document.getElementById('props');
const props = propsTarget ? JSON.parse(propsTarget.innerHTML) : {};
const {initialState, ...rest} = props;


const rootReducer = createRootReducer();
const debouncer = createDebounceMiddleware(KEYSTROKE_DEBOUNCE_TIME);
const composeEnhancers = shouldDevToolsBeInjected() ?
	window.__REDUX_DEVTOOLS_EXTENSION_COMPOSE__ : compose;

function getEntityEditor() {
	return <UnifiedForm validator={validateEditionForm} {...extractChildProps(rest)}/>;
}

const store = createStore(
	rootReducer,
	fromJS(initialState),
	composeEnhancers(applyMiddleware(debouncer, ReduxThunk))
);

const markup = (
	<Layout {...extractLayoutProps(rest)}>
		<Provider store={store}>
			{getEntityEditor()}
		</Provider>
	</Layout>
);

hydrateRoot(document.getElementById('target'), markup);
