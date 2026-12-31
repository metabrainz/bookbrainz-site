-- Add "Printed" (printed / was printed by) Publisher-Edition relationship under "Manufactured" (BB-912)

BEGIN;

INSERT INTO bookbrainz.relationship_type (
	label,
	description,
	link_phrase,
	reverse_link_phrase,
	source_entity_type,
	target_entity_type,
	parent_id,
	child_order,
	deprecated
)
SELECT
	'Printed',
	'Links an edition to a publisher that printed it.',
	'printed',
	'was printed by',
	'Publisher',
	'Edition',
	parent.id,
	0,
	false
FROM bookbrainz.relationship_type AS parent
WHERE parent.label = 'Manufactured'
	AND parent.source_entity_type = 'Publisher'
	AND parent.target_entity_type = 'Edition'
	AND NOT EXISTS (
		SELECT 1
		FROM bookbrainz.relationship_type AS existing
		WHERE existing.label = 'Printed'
			AND existing.source_entity_type = 'Publisher'
			AND existing.target_entity_type = 'Edition'
	)
LIMIT 1;

COMMIT;
