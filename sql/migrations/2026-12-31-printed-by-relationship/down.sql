BEGIN;

DELETE FROM bookbrainz.relationship_type
WHERE label = 'Printed'
	AND link_phrase = 'printed'
	AND reverse_link_phrase = 'was printed by'
	AND source_entity_type = 'Publisher'
	AND target_entity_type = 'Edition'
	AND parent_id = (
		SELECT id
		FROM bookbrainz.relationship_type
		WHERE label = 'Manufactured'
			AND source_entity_type = 'Publisher'
			AND target_entity_type = 'Edition'
		LIMIT 1
	);

COMMIT;
