import 'dotenv/config';
import { client } from '../src/services/redis';

const run = async () => {
    await client.hSet('car1', {
        color: 'red',
        year: 1950
    });  
    await client.hSet('car2', {
        color: 'red',
        year: 190
    });    
    await client.hSet('car', {
        color: 'red',
        year: 950
    });

    const commands = [1,2,3].map((i) => {
        return client.hGetAll(`car${i}`);
    });
    const results = await Promise.all(commands);

    console.log(results);
};
run();
