import type { CreateItemAttrs } from '$services/types';
import { client } from '$services/redis';
import { genId } from '$services/utils';
import { serialize } from './serialize';
import { itemsKey, itemByViewsKey, itemByEndingAtKey, itemsByPriceKey } from '$services/keys';
import { deserialize } from './deserialize';

export const getItem = async (id: string) => {
    const item = await client.hGetAll(itemsKey(id));
    if (Object.keys(item).length === 0) {
        return null;
    }
    return deserialize(id, item);
};

export const getItems = async (ids: string[]) => {
    const commands = ids.map((id) => {
        return client.hGetAll(itemsKey(id))
    });
    const items = await Promise.all(commands);
    return items.map((item, index) => {
        if (Object.keys(item).length === 0) {
            return null;
        }
        return deserialize(ids[index], item);
    })
};

export const createItem = async (attrs: CreateItemAttrs) => {
    const id = genId();

    await Promise.all([
        client.hSet(itemsKey(id), serialize(attrs)),
        client.zAdd(itemByViewsKey(), { score: 0, value: id }),
        client.zAdd(itemByEndingAtKey(), { score: attrs.endingAt.toMillis(), value: id }),
        client.zAdd(itemsByPriceKey(), { score: 0, value: id })
    ]);
    return id;
};
