import { client } from '$services/redis';
import { itemByEndingAtKey, itemsKey } from '$services/keys';
import { deserialize } from './deserialize';

export const itemsByEndingTime = async (
	order: 'DESC' | 'ASC' = 'DESC',
	offset = 0,
	count = 10
) => {
	const ids = await client.zRange(
		itemByEndingAtKey(),
		Date.now(),
		'+inf',
		{
			BY: 'SCORE',
			LIMIT: {
				offset,
				count
			}
		}
	);
	const results = await Promise.all(
		ids.map(async (id) => {
			const item = await client.hGetAll(itemsKey(id));
			if (Object.keys(item).length === 0) {
				return null;
			}
			return deserialize(id, item);
		})
	);
	return order === 'DESC' ? results.reverse() : results;
};
