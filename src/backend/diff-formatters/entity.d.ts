import type {EntityDiff} from '../../common/types/revision';


export function formatEntityDiffs(diffs: unknown, entityType: string, entityFormatter: (change: {path: string[]}) => unknown): EntityDiff[];
