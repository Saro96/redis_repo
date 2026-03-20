import type { CreateBidAttrs, Bid } from '$services/types';
import { client, withLock } from '$services/redis';
import { bidHistoryKey, itemsKey, itemsByPriceKey } from '$services/keys';
import { DateTime } from 'luxon';
import { getItem } from './items';

export const createBid = async (attrs: CreateBidAttrs) => {
	return withLock(attrs.itemId, async ( lockedClient: typeof client, signal: any) => { 
		const item = await getItem(attrs.itemId);

		if (!item) {
			throw new Error('Item not found');
		}
		if (item.price >= attrs.amount) {
			throw new Error('Bid amount must be higher than current price');
		}
		if (item.endingAt.diff(DateTime.now()).toMillis() < 0) {
			throw new Error('Cannot place bid on ended item');
		}
		const serialized = serializeHystory(attrs.amount, attrs.createdAt.toMillis());
		if (signal.expired) {
			throw new Error('Could not acquire lock in time');
		}
		Promise.all([
			lockedClient.rPush(bidHistoryKey(attrs.itemId), serialized),
			lockedClient.hSet(itemsKey(attrs.itemId), {
				price: attrs.amount,
				bids: item.bids + 1,
				highestBidUserId: attrs.userId
			}),
			lockedClient.zAdd(itemsByPriceKey(), { score: attrs.amount, value: attrs.itemId })
		]);
	});
	// return client.executeIsolated(async (isolatedClient) => {
	// 	await isolatedClient.watch(itemsKey(attrs.itemId));

	// 	const item = await getItem(attrs.itemId);
	// 	if (!item) {
	// 		throw new Error('Item not found');
	// 	}
	// 	if (item.price >= attrs.amount) {
	// 		throw new Error('Bid amount must be higher than current price');
	// 	}
	// 	if (item.endingAt.diff(DateTime.now()).toMillis() < 0) {
	// 		throw new Error('Cannot place bid on ended item');
	// 	}
	// 	const serialized = serializeHystory(attrs.amount, attrs.createdAt.toMillis());

	// 	return isolatedClient.
	// 		multi().
	// 		rPush(bidHistoryKey(attrs.itemId), serialized)
	// 		.hSet(itemsKey(attrs.itemId), {
	// 			price: attrs.amount,
	// 			bids: item.bids + 1,
	// 			highestBidUserId: attrs.userId
	// 		})
	// 		.zAdd(itemsByPriceKey(), { score: attrs.amount, value: attrs.itemId })
	// 	.exec();
	// });
};

export const getBidHistory = async (itemId: string, offset = 0, count = 10): Promise<Bid[]> => {
	const startIndex = -1 * offset - count;
	const endIndex = -1 - offset;
	
	const range = await client.lRange(bidHistoryKey(itemId), startIndex, endIndex);
	return range.map(deserializeHistory);
};

const serializeHystory = (amount: number, createdAt: number) => {
	return `${amount}:${createdAt}`;
}

const deserializeHistory = (store: string) => {
	const [amountStr, createdAtStr] = store.split(':');
	return {
		amount: parseFloat(amountStr),
		createdAt: DateTime.fromMillis(parseInt(createdAtStr))
	};
}