const { Client } = require('pg');

const client = new Client({
  host: 'localhost',
  port: 5432,
  user: 'postgres',
  password: 'password',
  database: 'Pentacore',
});

async function run() {
  await client.connect();

  const res = await client.query(
    "SELECT id, resource_type, resource_id, url, sort_order, is_default FROM files WHERE resource_type = 'product'"
  );
  console.log('Files with resource_type = product in DB:');
  console.log(JSON.stringify(res.rows, null, 2));

  await client.end();
}

run().catch(console.error);
