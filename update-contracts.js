const fs = require('fs');
const addresses = require('./deployment-addresses.json');
const postContractArtifact = require('./artifacts/contracts/PostContract.sol/PostContract.json');

let contractsJs = fs.readFileSync('./frontend/src/config/contracts.js', 'utf8');

// Update addresses
contractsJs = contractsJs.replace(/POST_CONTRACT: "0x[a-fA-F0-9]+"/, `POST_CONTRACT: "${addresses.contracts.PostContract}"`);
contractsJs = contractsJs.replace(/SOCIAL_CONTRACT: "0x[a-fA-F0-9]+"/, `SOCIAL_CONTRACT: "${addresses.contracts.SocialContract}"`);
contractsJs = contractsJs.replace(/PROFILE_CONTRACT: "0x[a-fA-F0-9]+"/, `PROFILE_CONTRACT: "${addresses.contracts.ProfileContract}"`);

// Update POST_CONTRACT_ABI
const abiRegex = /export const POST_CONTRACT_ABI = \[.*?\];/s;
contractsJs = contractsJs.replace(abiRegex, `export const POST_CONTRACT_ABI = ${JSON.stringify(postContractArtifact.abi)};`);

fs.writeFileSync('./frontend/src/config/contracts.js', contractsJs);
console.log('Updated contracts.js');
