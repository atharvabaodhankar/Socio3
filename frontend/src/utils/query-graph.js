
const GRAPH_URL = "https://api.studio.thegraph.com/query/1745627/socio-3/0.0.1";

const run = async () => {
  const query = `
    query {
      users(first: 100) {
        id
        username
        profileIpfsHash
        profileUpdatedAt
      }
    }
  `;

  const response = await fetch(GRAPH_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query })
  });

  const result = await response.json();
  console.log("=== THE GRAPH USERS ===");
  console.log(JSON.stringify(result.data, null, 2));
};

run().catch(console.error);
