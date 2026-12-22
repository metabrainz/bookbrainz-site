/*
 * Copyright (C) 2016  Daniel Hsing
 * 				 2016  Max Prettyjohns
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
import Achievement from '../../forms/parts/achievement';
import DragAndDrop from '../../input/drag-and-drop';
import PropTypes from 'prop-types';
import React from 'react';
import {withTranslation} from 'react-i18next';


const {Button, CardDeck, Col, Form, Row} = bootstrap;
const profileRanks = [1, 2, 3];

/**
 * Renders the document and displays the 'Editor Achievements Tab'.
 */
class EditorAchievementTab extends React.Component {
	/**
	 * Initializes the component state.
	 * @constructor
	 * @param {object} props - Properties passed to the component.
	 */
	constructor(props) {
		super(props);
		this.state = {
			achievement: props.achievement,
			duplicateBadge: false,
			editor: props.editor,
			selected: Object.fromEntries((props.currAchievement.model ?? []).map(
				({achievement, profileRank}) => [profileRank, achievement]
			))
		};
	}

	/**
	 * Update a slot only if the badge is available.
	 * @param {number} rank - The slot to update.
	 * @param {number|null} id - An unlocked badge ID, or null to clear the slot.
	 */
	handleBadgeChange = (rank, id) => {
		this.setState(({achievement, selected}) => {
			if (id !== null && profileRanks.some(other => other !== rank && selected[other]?.id === id)) {
				return {duplicateBadge: true};
			}
			const badge = achievement.model.find(item => item.id === id && item.unlocked);
			if (id !== null && !badge) {
				return null;
			}
			return {duplicateBadge: false, selected: {...selected, [rank]: badge}};
		});
	};

	/**
	 * Renders the Editor Achievements list. Also splits the
	 * achievements into Unlocked and Locked achievements.
	 * @returns {Array} - An array containing rendered achievements
	 * list split into Unlocked and Locked.
	 */
	renderAchievements() {
		const achievements = [];
		const locked = [];
		this.state.achievement.model.forEach(achievement => {
			const achievementHTML = (
				<Achievement
					achievement={achievement}
					key={`${this.state.editor.id}${achievement.id}`}
				/>
			);
			if (achievement.unlocked) {
				achievements.push(achievementHTML);
			}
			else {
				locked.push(achievementHTML);
			}
		});
		return [achievements, locked];
	}

	/**
	 * Renders the EditorAchievements page, which displays all the achievements
	 * (both unlocked and locked) of the editor, along with a RankUpdate form.
	 * @returns {ReactElement} a HTML document which displays the
	 * EditorAchievements page.
	 */
	render() {
		// eslint-disable-next-line id-length
		const {t: translate} = this.props;
		const [achievements, locked] = this.renderAchievements();

		let rankUpdate;
		if (this.props.isOwner) {
			rankUpdate = (
				<Form
					className="padding-bottom-1"
					id="rankSelectForm"
					method="post"
				>
					<CardDeck className="mb-3">
						{profileRanks.map(rank => (
							<DragAndDrop
								achievement={this.state.selected[rank]}
								key={rank}
								rank={rank}
								onChange={this.handleBadgeChange}
							/>
						))}
					</CardDeck>
					{this.state.duplicateBadge &&
						<p className="text-danger" role="alert">
							{translate('pages.achievements.duplicateBadge')}
						</p>}
					<span className="margin-left-1">
						<Button type="submit" variant="success">
							{translate('common.button.update')}
						</Button>
						<span className="margin-left-1">
							{translate('pages.achievements.unsetInstructions')}
						</span>
					</span>
				</Form>
			);
		}

		// The height of the navigation bar, under which the rank form stays while scrolling
		const NAVBAR_HEIGHT = 64;
		return (
			<Row>
				<Col lg={{offset: 1, span: 10}}>
					<div id="achievementsForm">
						<div
							style={{
								background: 'white',
								borderBottom: '1px solid #ebe2df',
								marginTop: NAVBAR_HEIGHT,
								position: 'sticky',
								top: NAVBAR_HEIGHT,
								zIndex: 10
							}}
						>
							{rankUpdate}
						</div>
						<div style={{zIndex: 1}}>
							<div className="h1">{translate('pages.achievements.unlockedHeading')}</div>
							{achievements}
							<div className="h1">{translate('pages.achievements.lockedHeading')}</div>
							{locked}
						</div>
					</div>
				</Col>
			</Row>
		);
	}
}

EditorAchievementTab.displayName = 'EditorAchievementTab';
EditorAchievementTab.propTypes = {
	achievement: PropTypes.shape({
		model: PropTypes.array
	}).isRequired,
	currAchievement: PropTypes.shape({
		model: PropTypes.array
	}).isRequired,
	editor: PropTypes.shape({
		authenticated: PropTypes.bool,
		id: PropTypes.number
	}).isRequired,
	isOwner: PropTypes.bool.isRequired,
	// eslint-disable-next-line id-length
	t: PropTypes.func.isRequired
};

export default withTranslation()(EditorAchievementTab);
