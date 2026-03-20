import type { CreateUserAttrs } from '$services/types';
import { genId } from '$services/utils';
import { client } from '$services/redis';
import { usersKey, usernamesUniqueKey, usernamesKey } from '$services/keys';

export const getUserByUsername = async (username: string) => {
    const score = await client.zScore(usernamesKey(), username);
    if (score === null) {
        throw new Error('User not found');
    }
    const id = score.toString(16);
    const user = await client.hGetAll(usersKey(id));
    return deserialize(id, user);
};

export const getUserById = async (id: string) => {
    const user = await client.hGetAll(usersKey(id));
    return deserialize(id, user);
};

export const createUser = async (attrs: CreateUserAttrs) => {
    const id = genId();

    const exists = await client.sIsMember(usernamesUniqueKey(), attrs.username);
    if (exists) {
        throw new Error('Username already exists');
    }
    
    await client.hSet(usersKey(id), serialize(attrs));
    await client.sAdd(usernamesUniqueKey(), attrs.username);
    await client.zAdd(usernamesKey(), { 
        score: parseInt(id, 16), 
        value: attrs.username 
    });
    return id;
};

const serialize = (user: CreateUserAttrs) => {
    return {
        username: user.username,
        passwordHash: user.password
    };
};

const deserialize = (id: string, user: { [key: string]: string }) => {
    return {
        id,
        username: user.username,
        password: user.passwordHash
    };
}