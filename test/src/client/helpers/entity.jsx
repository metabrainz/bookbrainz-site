/*
 * Copyright (C) 2026  MetaBrainz Foundation
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 */

import {I18nextProvider, getI18n, setI18n} from 'react-i18next';
import {
	entityToOption, getAliasLanguageCode, getEntityLabel, getEntityLabelText, getEntitySecondaryAliases
} from '../../../../src/client/helpers/entity';
import EntityLink from '../../../../src/client/components/entity-link';
import EntityTitle from '../../../../src/client/components/pages/entities/title';
import React from 'react';
import {createI18n} from '../../../../src/common/i18n/i18n';
// eslint-disable-next-line import/no-internal-modules
import english from '../../../../public/locales/en/translation.json';
import {expect} from 'chai';
import {renderToStaticMarkup} from 'react-dom/server';


const resources = {
	en: {translation: english},
	fr: {
		translation: {
			common: {entityType: {work: 'Œuvre'}, unnamed: '(sans nom)'},
			pages: {
				entity: {
					deletedEntityType: '{{type}} supprimé {{bbid}}',
					thisTypeWasDeleted: 'Ce {{type}} a été supprimé',
					unnamedLabel: 'Sans nom',
					unnamedType: '{{type}} sans nom {{bbid}}'
				}
			}
		}
	}
};
const unnamed = {bbid: 'test-bbid', dataId: 1, type: 'Work'};
const deleted = {...unnamed, dataId: null};

describe('Entity helper translations', () => {
	let previousI18n;
	let englishI18n;
	let frenchI18n;
	beforeEach(() => {
		previousI18n = getI18n();
		englishI18n = createI18n('en', resources, ['en', 'fr']);
		frenchI18n = createI18n('fr', resources, ['en', 'fr']);
	});

	afterEach(() => {
		setI18n(previousI18n);
	});

	it('uses each supplied translator for fallback options and plain-text titles', () => {
		expect(entityToOption(unnamed, englishI18n.t).text).to.equal('(unnamed)');
		expect(entityToOption(unnamed, frenchI18n.t).text).to.equal('(sans nom)');
		expect(getEntityLabelText(unnamed, englishI18n.t)).to.equal('Unnamed');
		expect(getEntityLabelText(unnamed, frenchI18n.t)).to.equal('Sans nom');
		expect(getEntityLabelText(deleted, frenchI18n.t)).to.equal('Œuvre supprimé test-bbid');
	});

	it('renders links and headings using their own provider instead of the last initialized locale', () => {
		const markup = renderToStaticMarkup(
			<div>
				<I18nextProvider i18n={englishI18n}>
					<EntityLink entity={unnamed}/>
				</I18nextProvider>
				<I18nextProvider i18n={frenchI18n}>
					<EntityTitle entity={deleted}/>
				</I18nextProvider>
			</div>
		);
		expect(markup).to.contain('(unnamed)');
		expect(markup).to.contain('Œuvre supprimé test-bbid');
	});
});

describe('Entity alias language attributes', () => {
	it('returns isoCode1 when present on an alias and null otherwise', () => {
		expect(getAliasLanguageCode({language: {isoCode1: 'de'}})).to.equal('de');
		expect(getAliasLanguageCode({language: {isoCode1: null}})).to.equal(null);
		expect(getAliasLanguageCode({})).to.equal(null);
	});

	it('wraps default alias names in a span with lang when available', () => {
		const germanEntity = {
			bbid: 'german-bbid',
			defaultAlias: {id: 1, language: {isoCode1: 'de'}, name: 'Der Prozess'},
			type: 'Work'
		};
		expect(renderToStaticMarkup(getEntityLabel(germanEntity))).to.equal('<span lang="de">Der Prozess</span>');
	});

	it('falls back to aliasSet.aliases for default alias language when defaultAlias.language is missing', () => {
		const entity = {
			aliasSet: {
				aliases: [
					{id: 1, language: {isoCode1: 'fr'}, name: 'Le Petit Prince'},
					{id: 2, language: {isoCode1: 'en'}, name: 'The Little Prince'}
				]
			},
			bbid: 'prince-bbid',
			defaultAlias: {id: 1, name: 'Le Petit Prince'},
			type: 'Work'
		};
		expect(renderToStaticMarkup(getEntityLabel(entity))).to.equal('<span lang="fr">Le Petit Prince</span>');
		expect(renderToStaticMarkup(getEntitySecondaryAliases(entity))).to.equal(
			'<ul class="inline-aliases"><li lang="en">The Little Prince</li></ul>'
		);
	});

	it('omits lang attribute when no isoCode1 language code is available', () => {
		const untaggedEntity = {
			aliasSet: {
				aliases: [
					{id: 1, language: null, name: 'Primary'},
					{id: 2, language: {isoCode1: null}, name: 'Secondary'}
				]
			},
			bbid: 'untagged-bbid',
			defaultAlias: {id: 1, name: 'Primary'},
			type: 'Work'
		};
		expect(getEntityLabel(untaggedEntity)).to.equal('Primary');
		expect(renderToStaticMarkup(getEntitySecondaryAliases(untaggedEntity))).to.equal(
			'<ul class="inline-aliases"><li>Secondary</li></ul>'
		);
	});

	it('keeps entity icons outside the lang span in EntityLink', () => {
		const englishI18n = createI18n('en', resources, ['en', 'fr']);
		const germanEntity = {
			bbid: 'german-bbid',
			defaultAlias: {id: 1, language: {isoCode1: 'de'}, name: 'Der Prozess'},
			type: 'Work'
		};
		const markup = renderToStaticMarkup(
			<I18nextProvider i18n={englishI18n}>
				<EntityLink entity={germanEntity}/>
			</I18nextProvider>
		);
		expect(markup).to.contain('<span lang="de">Der Prozess</span>');
		expect(markup).to.contain('<svg');
		expect(markup.indexOf('<svg')).to.be.below(markup.indexOf('<span lang="de">'));
	});
});
