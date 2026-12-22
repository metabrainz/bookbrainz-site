/*
 * Copyright (C) 2016  Max Prettyjohns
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
import React from 'react';
import {useTranslation} from 'react-i18next';


const {Card, Form} = bootstrap;
const {useCallback} = React;

/**
* The Achievement interface, defining the properties of an achievement.
* @typedef
* @property {string} name - The name of the achievement.
* @property {string} badgeUrl - The source URL of the achievement's badge image.
* @property {number} id - The ID of the achievement.
*/
export type Achievement = {
	badgeUrl: string | null;
	counter:number;
	description: string;
	id: number;
	name: string;
	unlocked: boolean;
};

type Props = {
	achievement: Pick<Achievement, 'badgeUrl' | 'id' | 'name'> | undefined;
	onChange: (rank: number, id: number | null) => void;
	rank: number;
};

/**
* A component for a drag-and-drop card that displays an achievement.
* The card displays an image of the achievement and allows the user to drag and drop a different achievement onto it.
* The parent form validates drops across all three slots.
* @param {Props} props - The selected badge, rank and change handler.
* @returns {JSX.Element} A React component that displays a drag-and-drop card for an achievement.
*/
function DragAndDrop({achievement, onChange, rank}: Props): JSX.Element {
	const {t: translate} = useTranslation();
	const handleClick = useCallback((event: React.MouseEvent<HTMLDivElement>) => {
		event.preventDefault();
		onChange(rank, null);
	}, [onChange, rank]);
	const handleDragOver = useCallback((event: React.DragEvent<HTMLDivElement>) => {
		event.preventDefault();
	}, []);
	const handleDrop = useCallback((event: React.DragEvent<HTMLDivElement>) => {
		event.preventDefault();
		let id: unknown;

		try {
			id = JSON.parse(event.dataTransfer.getData('text'))?.id;
		}
		catch {
			return;
		}
		if (typeof id === 'number') {
			onChange(rank, id);
		}
	}, [onChange, rank]);
	return (
		<Card
			bg="light"
			onClick={handleClick}
			onDragOver={handleDragOver}
			onDrop={handleDrop}
		>
			<Card.Img
				className="mt-4"
				height={100}
				src={achievement?.badgeUrl ?? '/images/blankbadge.svg'}
				variant="top"
			/>
			<Card.Body className="text-center">
				<Form.Group>
					<Form.Control
						name={`rank${rank}`}
						type="hidden"
						value={achievement?.id ?? ''}
					/>
				</Form.Group>
				<div className="h3">
					{achievement?.name ?? translate('pages.profile.dragBadgeToSet')}
				</div>
			</Card.Body>
		</Card>
	);
}

DragAndDrop.displayName = 'DragAndDrop';

export default DragAndDrop;
