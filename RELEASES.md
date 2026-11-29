# Release Notes

## Releases

- [v1.30.0](#samourai-dojo-v1300)
- [v1.29.3](#samourai-dojo-v1293)
- [v1.29.2](#samourai-dojo-v1292)
- [v1.29.1](#samourai-dojo-v1291)
- [v1.29.0](#samourai-dojo-v1290)
- [v1.28.2](#samourai-dojo-v1282)
- [v1.28.1](#samourai-dojo-v1281)
- [v1.28.0](#samourai-dojo-v1280)
- [v1.27.0](#samourai-dojo-v1270)
- [v1.26.1](#samourai-dojo-v1261)
- [v1.26.0](#samourai-dojo-v1260)
- [v1.25.0](#samourai-dojo-v1250)

## Samourai Dojo v1.30.0

### Notable changes

#### Dojo maintenance tool

The maintenance tool has been rebuilt with React and a dark theme. Existing monitoring, pairing, API key management, address and transaction tools, and block rescan workflows remain available.
API keys now have distinct active, disabled, and expired states. The scheduled transaction view has also been updated, and centralized token refresh handling improves session recovery when several requests need a new access token at the same time.

#### Backend and database modernization

The backend has been migrated to TypeScript, REST API handlers now use Hono, package management uses pnpm, and tests have moved from Mocha to Vitest. API compatibility tests cover authentication, account responses, transaction submission, scheduling, and block rescans.
The Docker backend now runs on Node.js v26.
Application coordination has been simplified: imports and Auth47 challenges are managed within the Accounts process, and the fee estimator runs in an internal worker thread. PM2 continues to supervise the services.

Database access now uses the MariaDB connector. Large reads use streaming, bulk inserts are split into bounded batches while preserving atomicity, and transaction history and output lookups have been optimized with updated queries and indexes.

#### Rust Bitcoin integration

Bitcoin transaction and block parsing, address derivation, extended public key handling, and message signature verification now use `@dojo-tools/rust-bitcoin-wasm` in place of `bitcoinjs-lib` and related libraries. The integration uses Rust Bitcoin compiled to WebAssembly, with regression tests covering Dojo's Bitcoin operations and compatibility behavior.

#### Bitcoin Core 32.1

This version updates Bitcoin Core to v32.1. The maximum number of simultaneous RPC HTTP connections can be configured with `BITCOIND_RPC_MAX_CONNECTIONS` in `docker-bitcoind.conf`, with a default of 64 shared by Dojo and connected services.

After upgrading, users of the bundled Bitcoin Core can optionally run `./dojo.sh upgrade-txindex` to reclaim disk space by rebuilding the transaction index in the smaller Core 32 format. Existing indexes remain compatible, so this step is not required.
The command stops Dojo and removes only the transaction index before restarting the services. Blocks, chainstate, and Dojo's database are preserved, and no blockchain download is required. Rebuilding can take several hours, and historical transaction lookups can fail until it finishes. The rebuilt index cannot be read by older Core releases; downgrading requires another index rebuild.

See the [upgrade documentation](doc/DOCKER_setup.md#rebuild-the-transaction-index-in-the-core-32-format) for details.

PowerPC support has been removed from the bundled Bitcoin Core image.

Bitcoin Core no longer attempts to manage an onion service through Tor's control port. The Tor container continues to manage the onion service, and Core continues to use the configured Tor SOCKS proxy.

#### Mempool database

Mempool now uses its own database and user within Dojo's existing MariaDB service instead of a separate database container. The database and user are provisioned automatically, including on existing Dojo installations.
Existing data in the former Mempool database volume is not transferred automatically to the shared service.

#### Authentication and reliability

When authentication is mandatory, WebSocket clients must send a valid access token within 60 seconds of connecting. The Accounts process allows at most 32 connections awaiting authentication and 256 WebSocket connections in total. Excess upgrades receive HTTP 503, and authentication failures close the connection.

Auth47 challenges validate their intended callback resource and can only be consumed once. Approval does not extend a challenge's ten-minute lifetime.
Latest block tracking now has bounded RPC retries, timeouts, and recovery handling, including during chain reorganizations. Malformed mempool notifications and individual PandoTx transaction failures are handled without interrupting processing of subsequent transactions.

#### Transaction fee rate precision

The transaction API now returns `feerate` and `vfeerate` with one decimal place instead of rounding to whole numbers, improving the representation of low fee rates.

### Changelog

- Replace bitcoinjs-lib and related libraries with rust-bitcoin-wasm [1576b27](1576b27)
- Fix transaction index upgrade version detection and data directory handling [96dbc7f](96dbc7f)
- Add libzmq5 runtime dependency for Fulcrum [7f0fc04](7f0fc04)
- Bump Docker backend Node.js to v26 [885f1d8](885f1d8)
- Disable Bitcoin Core's connection to the Tor control port [ea1f37b](ea1f37b)
- Updated Nginx to v1.31.9 [bf53f0c](bf53f0c)
- Updated Tor to v0.4.9.17 [5fc8105](5fc8105)
- Enforce WebSocket authentication deadlines and connection limits [d06ddce](d06ddce)
- Harden PandoTx polling and transaction processing [9bb4e96](9bb4e96)
- Updated dependencies [44a5e1c](44a5e1c), [b63210b](b63210b), [b2ee6a4](b2ee6a4)
- Use QuickLRU for Auth47 nonce storage [c3832e6](c3832e6)
- Removed PowerPC support [be75d64](be75d64)
- Upgrade Bitcoin Core to v32.1 and add optional transaction index rebuild [ebd333a](ebd333a)
- Return transaction fee rates with one decimal place [3cfb9a6](3cfb9a6)
- Harden latest block RPC refresh and recovery [c542fff](c542fff)
- Handle malformed mempool raw transaction notifications [185dfe1](185dfe1)
- Move Mempool database to Dojo's existing MariaDB service [473b752](473b752)
- Optimize database queries and indexes [b3da37b](b3da37b)
- Change JWT issuer to Samourai Dojo [6c5ec08](6c5ec08)
- Migrate REST API handlers to Hono [99266b4](99266b4)
- Centralize admin API token refresh handling [e862dbb](e862dbb)
- Improve scheduled transaction monitoring layout [ce129fa](ce129fa)
- Strengthen database typing and batch insert handling [2745a20](2745a20)
- Stream database reads and batch inserts [f9b8fd8](f9b8fd8)
- Migrate database wrapper from mysql2 to MariaDB [c25da2b](c25da2b)
- Migrate tests from Mocha to Vitest [fb0f103](fb0f103)
- Remove application IPC where one process owns the data [4b19f0d](4b19f0d)
- Bump Fulcrum to v2.1.4 [9d19cd1](9d19cd1)
- Bump Mempool Space to v3.3.2 [288fbfc](288fbfc)
- Migrate backend to TypeScript, package management to pnpm, and rebuild admin app with React [f4c2f27](f4c2f27)
- Fix setup documentation commands and rsync options [e571681](e571681)
- Show disabled API key states in admin panel [cad9092](cad9092)
- Restyle admin panel with dark theme and state indicators [6393d48](6393d48)
- Validate Auth47 challenge resources [a7ab6e9](a7ab6e9)
- Biome fixes [8e38dc5](8e38dc5)
- Migrate WebSocket library to ws and allow zeromq build scripts [73dcb8b](73dcb8b)
- Fix Esplora transaction double-counting on paginated address scans [cb0b2bf](cb0b2bf)
- Update Snowflake to v2.15.3 [051d9eb](051d9eb)
- Fix LegacyKeyValueFormat Dockerfile warnings [436d00a](436d00a)
- Updated PayNym link [320180c](320180c)
- Add zmqpubsequence support [4834ec7](4834ec7)

### Credits

- DojoCoder
- Undead_KYC3
- btcwrestle
- ottosch
- lamanetwork

## Samourai Dojo v1.29.3

### Changelog

- Fixed permissions on mysql docker image files [1e87e6ae](1e87e6ae)

## Samourai Dojo v1.29.2

### Changelog

- Remove bitcoind from mempool dependencies [146f0a43](146f0a43)
- Bump Fulcrum to v2.1.1 [bb4ef189](bb4ef189)

## Samourai Dojo v1.29.1

### Notable changes

Reverted bitcoinjs updated that cause block sync to stall.

### Changelog

- Updated lockfile [77ebbeeb](77ebbeeb)
- Reverted dependency update [d5ae6ad9](d5ae6ad9)

## Samourai Dojo v1.29.0

### Notable changes

#### Mempool Space block explorer

This version adds support for Mempool Space block explorer. A user can now choose between Mempool Space and BTC-RPC Explorer as an integrated explorer for their paired wallet.

#### Addrindexrs deprecated, added Electrs support

Addrindexrs has been deprecated in favor of electrs as an option for users with low-performance devices.

### Changelog

- Login interface changes and style formatting [cfc0c55](cfc0c55)
- Fix host extraction for ipv6 [00072d7](00072d7)
- Lower high watermark for block processing in normal mode [61cf623](61cf623)
- Update migration instructions for Fulcrum v2 and fix typo in file name [96de815](96de815)
- Lower default min relay tx fee to 0.1 sat/vbyte [1b67f23](1b67f23)
- Bump Bitcoin Core to v31.0 [a51d34dd](a51d34dd)
- Bump docker images [973b6ab](973b6ab)
- Updated dependencies [42226d0](42226d0)
- Bump Fulcrum to v2.1.0 [3f48fae](3f48fae)
- Added Mempool Space block explorer [51a9122](51a9122)
- Deprecated addrindexrs, added electrs support [8ede6ca](8ede6ca)
- Allow exposure of nginx (Dojo API) to network [e386fba](e386fba)
- Updated logo [a20bed2](a20bed2)
- Updated Tor to v0.4.9.6 and Snowflake to v2.13.1 [d6f7021](d6f7021)
- Updated pull policy for Soroban [dcdb0374](dcdb0374)
- Only initialize .conf files if they don't already exist [0c576f8d](0c576f8d)
- Migrated dependencies from `@samouraiwallet` to `@dojo-tools`, updated node engine requirement to >=24 [263bb484](263bb484)
- Adopt Biome linting and reformat Node services [21ba4766](21ba4766)
- Bump Mempool API and Web versions to 3.3.0 [f84b9d78](f84b9d78)

### Credits

- DojoCoder
- ottosch
- linkinparkrulz

## Samourai Dojo v1.28.2

### Changelog

- Bump Soroban to v0.4.2 (fix bandwidth issue) [177d133d](177d133d)
- Updated @samouraiwallet/one-dollar-fee-estimator (support for subsat feerates) [94e00118](94e00118)

## Samourai Dojo v1.28.1

### Changelog

- Fixed SSL file handling in Fulcrum container [14c01d70](14c01d70)

## Samourai Dojo v1.28.0

### Notable changes

### Fulcrum v2.0.0

This version updates Fulcrum to v2.0.0. This Fulcrum update brings more stability and better performance.
After Dojo uograde, Fulcrum needs to migrate its database to a new format which can take a couple of hours. During this time, it won't be possible to perform a rescan or wallet import.

**It is crucial** that this process is not interrupted (no Dojo shutdown/restart) because that would cause Fulcrum DB to end up corrupted.

Observe progress in Fulcrum logs to identify when this process has finished.

### Changelog

- Updated dependencies [bdda4a4a](bdda4a4a)
- Bump BTC-RPC Explorer to 3.5.1 [a30a00fa](a30a00fa)
- Use Node.js v22 [98f3ae8a](98f3ae8a)
- Updated base docker images to Bookworm [affd6f9a](affd6f9a)
- Use MARIADB_AUTO_UPGRADE env variable [0d158b32](0d158b32)
- Bump Fulcrum to v2.0.0 [8c2232ae](8c2232ae)

## Samourai Dojo v1.27.0

### Notable changes

#### Soroban P2P network

This version introduces Soroban P2P network. MyDojo (docker setup) users will automatically have Soroban installed as part of their Dojo.
Dojo will be able to leverage Soroban P2P network for various future applications.

Dojo already has its first feature based on Soroban: PandoTx.
PandoTx is a transaction transport layer - when your wallet pushes a transaction to Dojo, it will be relayed to a random Soroban node which will then push it to the Bitcoin network.
This also means that your Soroban node can receive other people's transactions and relay them to Bitcoin network.
This feature is meant to break the heuristic that a node relaying the transaction is closely coupled with person who made that transaction.

Pushing transactions through Soroban can be deactivated by setting `NODE_PANDOTX_PUSH=off` in `docker-node.conf`.

Processing incoming transactions from Soroban network can be deactivated by setting `NODE_PANDOTX_PROCESS=off` in `docker-node.conf`.

#### API key management

There has been an uptick of people providing their Dojos for the community. In order to make giving access to Dojo more manageable, the API key management has been introduced.
Dojo admins can now find new API management tab in their DMT. Here they can create unlimited number of API keys, assign labels for easy identification and set expiration of an API key.
This allows admins to not compromise their main API key and distribute specific API keys just to desired parties.

#### New API endpoints

Several new API endpoints have been created so that API consumers have better time developing new features on top of Dojo.

New:

- `/latest-block` - returns data about latest block
- `/txout/:txid/:index` - returns unspent output data
- `/support/services` - returns info about services that Dojo exposes

Updated:

- `/tx/:txid` - endpoint has been updated to return raw transaction with parameter `?rawHex=1`

The introduction of `/support/services` now also means that the explorer field in the Dojo pairing payload is deprecated.
While it will still be present, API consumers should switch to using this new endpoint to get explorer and other pairing information.

Please refer to the [API docs](doc/README.md) for details.

### Changelog

- Added Soroban and PandoTx functionality
- Update ban script to disconnect inbound Knots nodes [8ca7a8a1](8ca7a8a1)
- Regenerate fulcrum certificate if expired [4a2aba15](4a2aba15)
- Check if transaction already exists in pushTx [33ca0451](33ca0451)
- Bump BTC-RPC Explorer [3c3c48ed](3c3c48ed)
- Bump Tor to v0.4.8.16, bump Snowflake [eaf7c79d](eaf7c79d)
- Updated Bitcoin Core to v29.0 [b50bded2](b50bded2)
- Removed unnecessary middleware [f7591c36](f7591c36)
- Added "/latest-block" API endpoint [fa19416a](fa19416a)
- Added new information to transaction API endpoint [4433d4b1](4433d4b1)
- Added txout API endpoint [5376e16d](5376e16d)
- Added ability to manage API keys [a82e0e5e](a82e0e5e)
- Fixed DB update mechanism, added api_keys table [3de7e80f](3de7e80f)
- Add new /support/services RPC endpoint [8b4f39e4](8b4f39e4)
- Add an option to use blocksdir config for bitcoin blocks directory [d873d275](d873d275)
- Removed deprecated configuration [7b5c44fa](7b5c44fa)
- Updated Fulcrum to v1.12.0 [d073e59e](d073e59e)
- Updated Node.js dependencies [c1981d0b](c1981d0b), [fbc1f1e1](fbc1f1e1)
- Reconfigured container dependencies [d5a73c65](d5a73c65)
- Fix Snowflake git URL [7baa71c5](7baa71c5)
- Fix log path for testnet4 [c8c6a805](c8c6a805)
- Use prebuilt addrindexrs binaries [7dd4f55e](7dd4f55e)
- Add instructions to migrate blockchain/fulcrum [f00ac34b](f00ac34b)
- Added pull policies [425d6d6e](425d6d6e)

### Credits

- DojoCoder
- LaurentMT
- 零火怖
- ottosch
- greenart7c3

## Samourai Dojo v1.26.1

### Changelog

- Fixed Node.js build issues [5a2fc631](5a2fc631)
- Update fee estimator [43c01ddb](43c01ddb)
- Fixed addrindexrs installation [48c2f8f2](48c2f8f2)
- Updated Tor to v0.4.8.13 [ac3eeeec](ac3eeeec)
- Updated Snowflake to v2.10.1 [ac3eeeec](ac3eeeec)

## Samourai Dojo v1.26.0

### Notable changes

#### Testnet4 support

This version updates Bitcoin Core to v28.0 with support for testnet4.
If you wish to stay on testnet3, DO NOT upgrade.

Furthermore, testnet4 is only supported by Fulcrum. Addrindexrs does not support testnet4.

Dojo tracker will automatically detect block hash mismatch and will delete the block database and resync - all tracked addresses and XPUBs will stay tracked, only their history will be erased due to switch to new chain.

Fulcrum DB has to be deleted manually using `docker exec -it fulcrum rm -rf /home/fulcrum/.fulcrum/db`.

**Mainnet users are unaffected by this change.**

#### Snowflake bridges support in Tor

This version adds support for Snowflake bridges in Tor. Snowflake is a pluggable transport for Tor that uses WebRTC to disguise traffic.

[See documentation](./doc/DOCKER_advanced_setups.md#configure-tor-bridges) on how to setup Tor bridges.

### Changelog

- Updated dependencies
- Updated Fulcrum to v1.11.1
- Updated Bitcoin Core to v28.0 + testnet4 support
- Updated Tor to v0.4.8.12
- Updated MariaDB to v11.5.2
- Updated Nginx to v1.27.1
- Updated electrum client library
- Added support for Snowflake Tor bridges
- Better multistage build for Tor image
- Switch from axios to undici
- Updated documentation

## Samourai Dojo v1.25.0

### Notable changes

This version removes Whirlpool CLI due to Whirlpool coordinator beeing no longer active. `#FreeSamourai`

### Changes

- Removed Whirlpool CLI
- Updated Tor to v0.4.8.11
- Removed obsolete version field from docker compose files
- Fixed addrindexrs installation
- Fixed btc-rpc-ecplorer installation
- Updated Bitcoin Core to v27.0
- Removed unnecessary bip39 dependency
- Updated ZeroMQ
- Updated other dependencies
- Raised required Node.js version to v18
- Made changes to make docker images smaller

## Samourai Dojo v1.24.1

### Notable changes

This version contains new Whirlpool CLI v1.0.1 which fully uses Soroban (decentralized communication network) to mix with other participants.

### Features

- [d0edec76](d0edec76) - Updated Whirlpool CLI to v1.0.1
- [c9c466c8](c9c466c8) - Updated Fulcrum to v 1.10.0
- [8b62e2aa](8b62e2aa) - Shorten transaction cache lifetime to two days
- [f86d7229](f86d7229) - Prevent excessive memory usage by bitcoind

### Chores

- [3d7ba7c9](3d7ba7c9) - Removed unnecessary "async"

## Samourai Dojo v1.23.0

### Features

- [f9157373](f9157373) - Added syncMempool() method for better mempool synchronization
- [81b0a49d](81b0a49d) - Increase asyncPool size in checkUnconfirmed() from 3 to 5
- [6a4f421f](6a4f421f) - Get block count instead of whole blockchain info
- [7b143251](7b143251) - Added mempool persistence option

### Bugfixes

- [ffac3856](ffac3856) - Don't check unconfirmed transactions after start
- [bb5fee5a](bb5fee5a) - Catch error when checking docker compose version
- [fe9b7dc3](fe9b7dc3) - Updated bash scripts to use non-TTY docker exec
- [b446eaa0](b446eaa0) - Fix equality comparison in docker shell script

### Chores

- [7d5a2201](7d5a2201) - Refine type definitions in mysql-db-wrapper
- [f70e061b](f70e061b) - Update return type in getTransactionId function
- [b07787ba](b07787ba) - Updated Tor to v0.4.8.10
- [197b3096](197b3096) - Updated Whirlpool CLI to v0.10.17.1
- [8f3dd24b](8f3dd24b) - Updated Fulcrum to v1.9.8
- [f66dc97e](f66dc97e) - Updated Fee Estimator to v0.5.0
- [f2b12e08](f2b12e08) - Updated Estimator API
- [3d722938](3d722938) - Updated dependencies

## Samourai Dojo v1.22.0

### Features

- [e4a1cadb](e4a1cadb) - updated Node.js docker images to v20
- [d2fc1fdf](d2fc1fdf) - updated Tor to v0.4.8.9
- [fe0a7e10](fe0a7e10) - updated Fulcrum to v1.9.7
- [fd40267d](fd40267d) - updated Bitcoin Core to v26.0
- [125f8a0c](125f8a0c) - decline connections to unsupported bitcoin clients
- [4c261818](4c261818) - periodically ban Knots nodes
- [02b53e77](02b53e77) - make explorer slow-device-mode configurable
- [f398960c](f398960c) - added new `/seen` endpoint

### Bugfixes

- [74fcc68b](74fcc68b) - wrap unconfirmed transaction processing in try/catch
- [b588153d](b588153d) - update DB table banned_addresses

## Samourai Dojo v1.21.0

### Notable changes

#### $1 Fee Estimator

$1 Fee Estimator has been included into Dojo. Fee estimates calculated by this tool are available on API ([doc](./doc/GET_fees_estimator.md)).

### Features

- [271dcffe](https://code.samourai.io/dojo/samourai-dojo/-/commit/271dcffe) - updated to BTC-RPC Explorer 3.4.0
- [47e3d9a3](https://code.samourai.io/dojo/samourai-dojo/-/commit/47e3d9a3) - updated to Tor v0.4.8.5
- [5f26dd9a](https://code.samourai.io/dojo/samourai-dojo/-/commit/5f26dd9a) - updated tp Fulcrum v1.9.1
- [5a3c6d95](https://code.samourai.io/dojo/samourai-dojo/-/commit/5a3c6d95) - added $1 Fee Estimator
- [94e99dae](https://code.samourai.io/dojo/samourai-dojo/-/commit/94e99dae) - adjusted standard fee estimation
- [8a5da4af](https://code.samourai.io/dojo/samourai-dojo/-/commit/8a5da4af) - updated MariaDB Docker image
- [23400e24](https://code.samourai.io/dojo/samourai-dojo/-/commit/23400e24) - updated Nginx Docker image
- [5213ced5](https://code.samourai.io/dojo/samourai-dojo/-/commit/5213ced5) - added ability to connect to standalone MySQL over UNIX socket

### Bugfixes

- [332ad81f](https://code.samourai.io/dojo/samourai-dojo/-/commit/332ad81f) - store transactions in DB only once
- [d18d99aa](https://code.samourai.io/dojo/samourai-dojo/-/commit/d18d99aa) - force logs to go into /dev/null
- [d023b6b7](https://code.samourai.io/dojo/samourai-dojo/-/commit/d023b6b7) - run transaction unconfirmation in pool so the DB is not overwhelmed
- [b5e3586d](https://code.samourai.io/dojo/samourai-dojo/-/commit/b5e3586d) - fix rescan-blocks script

### Chores

- [85abb62c](https://code.samourai.io/dojo/samourai-dojo/-/commit/85abb62c) - fix release notes
- [68b09243](https://code.samourai.io/dojo/samourai-dojo/-/commit/68b09243) - updated dependencies
- [ace19ebe](https://code.samourai.io/dojo/samourai-dojo/-/commit/ace19ebe) - fix fees docs
- [21ea8ba4](https://code.samourai.io/dojo/samourai-dojo/-/commit/21ea8ba4) - added additional build stage to Whirlpool dockerfile

## Samourai Dojo v1.20.0

### Notable changes

#### Dojo tracker optimizations

Dojo tracker has optimized to run more efficiently during IBD and in full-mempool environment.

#### Bitcoin Core updated to v25.0

### Breaking

This version of Dojo requires users to run Node.js v16 or higher. My-dojo (docker setup) users are unaffected by this change.

### Change log

#### Features

- [MR 292](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/292) - major tracker optimizations
- [b4b891a3](https://code.samourai.io/dojo/samourai-dojo/-/commit/b4b891a3) - log error from parallel address derivation service
- [624eddf8](https://code.samourai.io/dojo/samourai-dojo/-/commit/624eddf8) - adjusted nginx gzip settings
- [ebb112ea](https://code.samourai.io/dojo/samourai-dojo/-/commit/ebb112ea) - refactored xlatXPUB function
- [8a2f49d0](https://code.samourai.io/dojo/samourai-dojo/-/commit/8a2f49d0) - added ability to display full tx HEX in DMT
- [1a868a3e](https://code.samourai.io/dojo/samourai-dojo/-/commit/1a868a3e) - updated to Bitcoin Core v25.0
- [1e269465](https://code.samourai.io/dojo/samourai-dojo/-/commit/1e269465) - updated Node.js containers to v18

#### Bugfixes

- [272098d8](https://code.samourai.io/dojo/samourai-dojo/-/commit/272098d8) - properly log mysql lock errors
- [f79c2ada](https://code.samourai.io/dojo/samourai-dojo/-/commit/f79c2ada) - fixed mysql queries in CLI scripts

#### Chores

- [76fd4bee](https://code.samourai.io/dojo/samourai-dojo/-/commit/76fd4bee), [26bfd550](https://code.samourai.io/dojo/samourai-dojo/-/commit/26bfd550) - raised IBD limit
- [7a8d7f53](https://code.samourai.io/dojo/samourai-dojo/-/commit/7a8d7f53) - removed unnecessary promise
- [880b0430](https://code.samourai.io/dojo/samourai-dojo/-/commit/880b0430) - updated tx cache description
- [b1f2db09](https://code.samourai.io/dojo/samourai-dojo/-/commit/b1f2db09) - updated Node.js dependencies
- [79497903](https://code.samourai.io/dojo/samourai-dojo/-/commit/79497903) - updated auth47
- [66c362ed](https://code.samourai.io/dojo/samourai-dojo/-/commit/66c362ed) - fixed ESlint errors
- [05ac896f](https://code.samourai.io/dojo/samourai-dojo/-/commit/05ac896f) - removed unnecessary bs58 dependency
- [88315bb1](https://code.samourai.io/dojo/samourai-dojo/-/commit/88315bb1), [48c9d289](https://code.samourai.io/dojo/samourai-dojo/-/commit/48c9d289) - JSdoc updates

## Samourai Dojo v1.19.2

### Change log

#### Changes

- [d4b70286](https://code.samourai.io/dojo/samourai-dojo/-/commit/d4b70286) - tweak IPC for remote importer
- [fb35ebf9](https://code.samourai.io/dojo/samourai-dojo/-/commit/fb35ebf9) - added IPC to auth REST API

## Samourai Dojo v1.19.1

### Change log

#### Fixes

- [b639c60f](https://code.samourai.io/dojo/samourai-dojo/-/commit/b639c60f) - allow apikey to be passed as query parameter

## Samourai Dojo v1.19.0

### Notable changes

#### Updated Bitcoin Core v24.0.1

This version of Bitcoin Core has a support for `-mempoolfullrbf` option. This option is disabled by default in Samourai Dojo.

#### Added option to use Auth47 for DMT auth

Users are now able to add their payment code. Inside `conf/docker-node.conf` just assign your payment code to the `NODE_PAYMENT_CODE` variable.

#### Updated Whirlpool CLI v0.10.16

This version of WHirlpool CLI brings several stability improvements that will help mixing to keep running even with Tor network disruptions.

### Change log

#### Features

- [5115cc46](https://code.samourai.io/dojo/samourai-dojo/-/commit/5115cc46) - updated to Bitcoin Core v24.0.1
- [f9674dd9](https://code.samourai.io/dojo/samourai-dojo/-/commit/f9674dd9) - updated Whirlpool CLI to v0.10.16
- [02cc549e](https://code.samourai.io/dojo/samourai-dojo/-/commit/02cc549e) - updated to Tor v0.4.7.13
- [3df9b526](https://code.samourai.io/dojo/samourai-dojo/-/commit/3df9b526) - updated bitcoinjs-lib
- [dc0edf9f](https://code.samourai.io/dojo/samourai-dojo/-/commit/dc0edf9f) - added noscript warning to DMT
- [991546a4](https://code.samourai.io/dojo/samourai-dojo/-/commit/991546a4) - added option to log-in via Auth47

#### Architecture

- [eb4e1ba4](https://code.samourai.io/dojo/samourai-dojo/-/commit/eb4e1ba4) - read address from scriptPubKey object
- [1a9ae068](https://code.samourai.io/dojo/samourai-dojo/-/commit/1a9ae068) - removed passport.js

#### Other

- [cfa68b01](https://code.samourai.io/dojo/samourai-dojo/-/commit/cfa68b01), [8a72a093](https://code.samourai.io/dojo/samourai-dojo/-/commit/8a72a093) updated Node.js dependencies
- [2d7e408c](https://code.samourai.io/dojo/samourai-dojo/-/commit/2d7e408c) - fixed ESLint errors
- [eb2d4c5e](https://code.samourai.io/dojo/samourai-dojo/-/commit/eb2d4c5e) - updated engines field
- [f3767966](https://code.samourai.io/dojo/samourai-dojo/-/commit/f3767966) - remove basic auth for BTC-RPC Explorer
- [e5de92d8](https://code.samourai.io/dojo/samourai-dojo/-/commit/e5de92d8) - use custom version of BTC-RPC Explorer to prevent leaks
- [3675df6f](https://code.samourai.io/dojo/samourai-dojo/-/commit/3675df6f) - inter-process communication for importer

### Credits

- DojoCoder
- dammkewl

## Samourai Dojo v1.18.1

### Change log

#### Bugfixes

- [314f9e7f](https://code.samourai.io/dojo/samourai-dojo/-/commit/314f9e7f) - added fallback for docker compose compatibility

## Samourai Dojo v1.18.0

### Notable changes

#### Added option to expose Fulcrum to local network

Fulcrum can now be exposed to the local network using the `INDEXER_EXTERNAL` variable in `conf/docker-indexer.conf`.
Fulcrum will expose both 50001 (TCP) and 50002 (SSL) ports.
Restart your Dojo to apply this variable change after successfully upgrading.

#### Added option to switch Tor circuits

Dojo CLI now has an option to switch Tor identity. This should make new connections to go over new circuits.

```shell
./dojo.sh tor newnym
```

### Change log

#### Features

- [22776e23](https://code.samourai.io/dojo/samourai-dojo/-/commit/22776e23) - added SSL support for Fulcrum
- [3e22100f](https://code.samourai.io/dojo/samourai-dojo/-/commit/3e22100f) - bump OBFS4
- [f8de0ba6](https://code.samourai.io/dojo/samourai-dojo/-/commit/f8de0ba6) - bump Tor
- [c4f6cdfb](https://code.samourai.io/dojo/samourai-dojo/-/commit/c4f6cdfb) - bump Fulcrum
- [00761e98](https://code.samourai.io/dojo/samourai-dojo/-/commit/00761e98) - bump addrindexrs
- [122f8cca](https://code.samourai.io/dojo/samourai-dojo/-/commit/122f8cca) - switch Tor circuits via CLI
- [fa68a361](https://code.samourai.io/dojo/samourai-dojo/-/commit/fa68a361) - expose Fulcrum ports

#### Bugfixes

- [f1d2cfb2](https://code.samourai.io/dojo/samourai-dojo/-/commit/f1d2cfb2) - fixed indexer not starting on docker restart
- [6f21f4d8](https://code.samourai.io/dojo/samourai-dojo/-/commit/6f21f4d8) - fix location of Fulcrum binaries

#### Architecture

- [4e96448d](https://code.samourai.io/dojo/samourai-dojo/-/commit/4e96448d) - fix docker cleanup
- [f89fc7f5](https://code.samourai.io/dojo/samourai-dojo/-/commit/f89fc7f5) - let docker stop bitcoind via stopsignal
- [cc9d4b8c](https://code.samourai.io/dojo/samourai-dojo/-/commit/cc9d4b8c) - use bullseye images instead of buster
- [a3b32477](https://code.samourai.io/dojo/samourai-dojo/-/commit/a3b32477) - verify addrindexrs release
- [26228abd](https://code.samourai.io/dojo/samourai-dojo/-/commit/26228abd) - updated scripts to use "docker compose"

#### Other

- [a788d279](https://code.samourai.io/dojo/samourai-dojo/-/commit/a788d279) - update docker installations instructions
- [fb83db75](https://code.samourai.io/dojo/samourai-dojo/-/commit/fb83db75) - added timeout for retrieval of indexer chaintip
- [9e26d736](https://code.samourai.io/dojo/samourai-dojo/-/commit/9e26d736) - log response status code
- [086331ea](https://code.samourai.io/dojo/samourai-dojo/-/commit/086331ea) - updated dependencies

## Samourai Dojo v1.17.0

### Change log

#### Architecture

- [9d84bfe6](https://code.samourai.io/dojo/samourai-dojo/-/commit/9d84bfe6) - upgrade Node.js
- [90c7cd6d](https://code.samourai.io/dojo/samourai-dojo/-/commit/90c7cd6d) - use PM2 for process management
- [515ae1b6](https://code.samourai.io/dojo/samourai-dojo/-/commit/515ae1b6) - bump block height defining IBD

#### Bugfixes

- [757cc927](https://code.samourai.io/dojo/samourai-dojo/-/commit/757cc927) - fix import/rescan with local importer
- [9aa604c0](https://code.samourai.io/dojo/samourai-dojo/-/commit/9aa604c0) - fix typos
- [9b11bd56](https://code.samourai.io/dojo/samourai-dojo/-/commit/9b11bd56) - fix DB errors

### Credits

- pajasevi
- Diverter

## Samourai Dojo v1.16.1

### Change log

#### Bugfixes

- [d4098ee7](https://code.samourai.io/dojo/samourai-dojo/-/commit/d4098ee7) - fix import of socks-proxy-agent
- [f7fcde06](https://code.samourai.io/dojo/samourai-dojo/-/commit/f7fcde06) - fix network setting for indexer

## Samourai Dojo v1.16.0

### Change log

#### Features

- [6e593919](https://code.samourai.io/dojo/samourai-dojo/-/commit/6e593919) - updated Tor to v0.4.7.8
- [3aea485f](https://code.samourai.io/dojo/samourai-dojo/-/commit/3aea485f) - updated Whirlpool CLI to v0.10.15
- [10f483e1](https://code.samourai.io/dojo/samourai-dojo/-/commit/10f483e1) - updated Fulcrum to v1.7.0
- [369d0d01](https://code.samourai.io/dojo/samourai-dojo/-/commit/369d0d01) - updated Bitcoin Core to v23.0
- [ddc9a780](https://code.samourai.io/dojo/samourai-dojo/-/commit/ddc9a780) - added new endpoint to get raw tx hex from tx id

#### Bugfixes

- [8873197b](https://code.samourai.io/dojo/samourai-dojo/-/commit/8873197b) - fixed testnet/mainnet config option of addrindexrs
- [ddef6c40](https://code.samourai.io/dojo/samourai-dojo/-/commit/ddef6c40) - fixed docker container execution and termination
- [672a450c](https://code.samourai.io/dojo/samourai-dojo/-/commit/672a450c) - minor dojo.sh fixes

#### Architecture

- [2c067848](https://code.samourai.io/dojo/samourai-dojo/-/commit/2c067848) - updated Node.js dependencies
- [79651aee](https://code.samourai.io/dojo/samourai-dojo/-/commit/79651aee) - raised max connections in db low_mem config
- [d1d234ac](https://code.samourai.io/dojo/samourai-dojo/-/commit/d1d234ac) - use Docker buildkit if available
- [ead1fa7a](https://code.samourai.io/dojo/samourai-dojo/-/commit/ead1fa7a) - tweak docker compose dependency tree

### Credits

- pajasevi
- dammkewl
- Diverter

## Samourai Dojo v1.15.0

### Notable changes

#### Added option to use Fulcrum as an indexer

#### Added option to enable bloom filters in Bitcoin Core

### Change log

#### Features

- [4768e8eb](https://code.samourai.io/dojo/samourai-dojo/-/commit/4768e8eb) - added option to Fulcrum as an indexer
- [fafa773b](https://code.samourai.io/dojo/samourai-dojo/-/commit/fafa773b) - added option to enable bloom filters in bitcoin core
- [306bca58](https://code.samourai.io/dojo/samourai-dojo/-/commit/306bca58) - check for duplicate TX output addresses instrict mode
- [b1b2b90a](https://code.samourai.io/dojo/samourai-dojo/-/commit/b1b2b90a) - better docker cleanup after upgrade

#### Architecture

- [47acfbde](https://code.samourai.io/dojo/samourai-dojo/-/commit/47acfbde) - added new electrum client for communication with Electrum RPC
- [e452a289](https://code.samourai.io/dojo/samourai-dojo/-/commit/e452a289) - fixed ESLint errors
- [56be1821](https://code.samourai.io/dojo/samourai-dojo/-/commit/56be1821) - updated Node.js dependencies
- [ff3f2525](https://code.samourai.io/dojo/samourai-dojo/-/commit/ff3f2525) - removed unnecessary Node.js package

### Credits

- pajasevi
- BTCxZelko
- dammkewl
- K3tan

## Samourai Dojo v1.14.0

### Notable changes

#### Updated Whirlpool CLI to v0.10.13

#### Faster Docker builds

Docker build when installing or upgrading is now faster thanks to parallelization.

### Change log

#### Bug fixes

- [9730cb6b](https://code.samourai.io/dojo/samourai-dojo/-/commit/9730cb6bbfb8cbbf94a9ed28ab95ab85ca8b9aec) - fixed ownership of files in Node.js container
- [781fe8de](https://code.samourai.io/dojo/samourai-dojo/-/commit/781fe8de169416ecd772ea19160bf524d6e31f6a) - fixed invalid call of electrum RPC
- [9f45bd90](https://code.samourai.io/dojo/samourai-dojo/-/commit/9f45bd90a39f404fb7d25138415e51cfeaca54dc) - added scheme and port to keyserver URI in bitcoin core Dockerfile

#### Features

- [93a4e9fc](https://code.samourai.io/dojo/samourai-dojo/-/commit/93a4e9fc930117c4bce3aa907e9726a5f82bc0de) - updated Whirlpool CLI to v0.10.13

#### Documentation

- [a64aad87](https://code.samourai.io/dojo/samourai-dojo/-/commit/a64aad87891893e6187f77cc05bba95dff86c276) - updated example of use of Tor bridges

#### Architecture

- [#mr264](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/264) - updated Node.js dependencies
- [7da28b16](https://code.samourai.io/dojo/samourai-dojo/-/commit/7da28b16db7a63e9b70f6884d07495ef6447167e) - switched to more performant MySQL library and refactored MySQL queries

## Samourai Dojo v1.13.0

### Notable changes

#### Added support for P2TR ouputs

Thanks to updated bitcoinjs-lib, Dojo now supports P2TR outputs

### Change log

#### Bug fixes

- [#mr268](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/268) fixed postmix ZPUB missing some transactions on import/rescan

#### Features

- [#mr245](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/245) make Tor socks port customizable
- [#mr259](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/259) removed need to use deprecated RPC field
- [#mr260](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/260) testnet: choose correct XPUB type in testnet DMT
- [#mr262](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/262) added ability to copy pairing payload from DMT
- [#mr263](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/263) raise indexer RPC timeout
- [#mr264](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/264) updated bitcoinjs-lib, added support for P2TR outputs
- [#mr266](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/266) updated BTC-RPC Explorer to v3.3.0

#### Architecture

- refactored codebase to use ES modules for more efficiency
- updated dependencies and removed unnecessary dependencies

#### Credits

- pajasevi
- Aaron Dewes
- ElkimXOC
- Crazyk031

## Samourai Dojo v1.12.1

### Change log

#### Bug fixes

- [#mr254](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/254) added missing container dependencies for zeromq build
- [#mr255](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/255) fixed imports/rescans not being processed correctly

#### Credits

- pajasevi
- Taylor Helsper

## Samourai Dojo v1.12.0

### Notable changes

#### Upgrade of bitcoind to v22.0

Upgrade to Bitcoin Core v22.0

#### Upgrade of Tor to v0.4.6.7

Upgrade to Tor v0.4.6.7 which removes support for outdated v2 onion services

#### Upgrade of BTC-RPC Explorer to v3.2.0

Upgrade to BTC-RPC Explorer v3.2.0

#### Stability improvements

Dojo stability has been improved by raising RPC timeout value and fixing uncaught promise rejections.
Stability issues have been encountered on non-standard installations which contain LND.

### Change log

#### Features

- [#mr252](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/252) updated Tor to 0.4.6.7
- [#mr249](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/249) updated Nginx to 1.21.3
- [#mr247](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/247) updated Bitcoin Core to 22.0
- [#mr246](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/246) updated BTC-RPC Explorer to 3.2.0
- [#mr248](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/248) added uacomment to identify Dojo bitcoind nodes on the network

#### Bug fixes

- [#mr251](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/251) raised RPC timeout value, fixed uncaught promise rejections

#### Credits

- pajasevi
- Ketominer

## Samourai Dojo v1.11.0

## Breaking

- Dojo now requires Node.js v14

#### Features

- [#mr242](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/242) postmix decoy change addresses
- [#mr241](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/241) update ZeroMQ and Node.js
- [#mr240](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/240) update Node.js dependencies
- [#mr239](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/239) update Tor and remove v2 onion addresses
- [#mr238](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/238) use RPC auth instead of basic auth
- other minor improvements

#### Bug fixes

- [#mr237](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/237) fix tracker initialization
- [commit 3ee4ecc6](https://code.samourai.io/dojo/samourai-dojo/-/commit/3ee4ecc645dc88632f4e7bfd00fafe602bcaef13) fix importing from local_bitcoind
- other minor fixes

## Samourai Dojo v1.10.1

#### Bug fixes

- [#mr236](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/236) fix auth errors
- [#mr237](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/237) fix zmq block notifications

#### Security

- [#mr235](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/235) apply middleware in correct order

#### Credits

- pajasevi
- lukechilds
- kenshin-samourai
- zeroleak

## Samourai Dojo v1.10.0

### Notable changes

#### Performances optimization

This release provides faster IBD, synchronization and rescans thanks to the optimization of multiple components of Dojo (Tracker, Importer, etc)

#### Export of XPUB activity

The Maintenance Tool now allows to export the activity history of a XPUB in CSV format

#### Upgrade of bitcoind to v0.21.1

Upgrade to Bitcoin Core v0.21.1

#### Upgrade of whirlpool to v0.10.11

Upgrade to whirlpool-cli 0.10.11

#### Upgrade of explorer to v3.1.1

Upgrade to btc-rpc-explorer 3.1.1

#### Upgrade of tor to v0.4.4.8

Upgrade to Tor v0.4.4.8

#### Upgrade of indexer to v0.5.0

Upgrade to addrindexrs v0.5.0

### Change log

#### MyDojo

- [#mr199](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/199) manage linux uids and gids as dojo system parameters
- [#mr200](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/200) manage ip addresses of containers as dojo system parameters
- [#mr201](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/201) disable rescan-lookahead field if data source is third_party_explorer
- [#mr202](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/202) reference db container by its ip address
- [#mr203](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/203) add export of xpub history in csv format
- [#mr204](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/204) upgrade whirlpool to whirlpool cli v0 10 10
- [#mr206](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/206) add support of config profiles for mysql
- [#mr207](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/207) upgrade tor to tor 0.4.4.8
- [#mr208](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/208) improve performances of blocks processing by the tracker
- [#mr209](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/209) improve performances of api
- [#mr210](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/210) better seriesCall
- [#mr211](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/211) add support of rest api provided by addrindexrs
- [#mr212](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/212) minor optimizations
- [#mr214](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/214) upgrade explorer to btc rpc explorer 3.0.0
- [#mr215](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/215) handle Error in sendError method
- [#mr217](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/217) optimize tracker (parallel processing of blocks)
- [#mr218](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/218) optimize derivation of addresses
- [#mr219](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/219) optimize remote importer
- [#mr221](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/221) implement util.splitList() with slice() instead of splice()
- [#mr222](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/222) determine bitcoin network based on config file instead of cli argument
- [#mr223](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/223) upgrade bitcoind to bitcoin core 0.21.1
- [#mr224](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/224) switch to buster-slim and alpine images
- [#mr226](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/226) upgrade btc-rpc-explorer to v3.1.1
- [#mr227](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/227) switch from express to tiny-http
- [#mr228](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/228) set NODE_ENV to production for optimization purposes
- [#mr232](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/232) upgrade whirlpool to whirlpool-cli v0.10.11

#### Bug fixes

- [#mr220](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/220) switch tx isolation mode to read-committed

#### Security

- [#mr216](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/216) upgrade node packages
- [#mr229](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/229) update node dependencies

#### Documentation

- [#mr225](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/225) update docker_advanced_setups.md - fix typo

#### Credits

- flatcloud0b3
- kenshin-samourai
- LaurentMT
- MrHash
- pajasevi

## Samourai Dojo v1.9.0

### Notable changes

#### Maintenance Tool: multiple UX improvements

_Status screen_

The status screen now displays information related to the Dojo database and to the data source used by Dojo for its imports and rescans. This screen provides a high level view of the state of the Dojo instance, that can be shared for support.

_XPUB Tool_

- Progress made is now displayed during an import or a rescan.
- New feature allowing to delete a XPUB tracked by Dojo.
- Improved management of timeouts by the authentication system.

#### Dojo Shell Script: improvements

- Script automatically stops if build fails during install/upgrade operation.
- Script returns a not null exit code if build fails or if install/upgrade operation is cancelled.
- Dojo is automatically stopped if an upgrade operation is launched with Dojo up and running.
- A cleanup of old Dojo versions is automatically processed at the end of successful upgrade operations.

#### New configuration options

Addition of two new configuration options:

- BITCOIND_LISTEN_MODE (in docker-bitcoind.conf): When set to `off`, the fullnode will refuse incoming connections. Default = `on`.
- WHIRLPOOL_COORDINATOR_ONION (in docker-whirlpool.conf): When set to `on`, whirlpool-cli will contact the coordinator through its onion address. When set to `off`, clearnet address will be used (through Tor). Default = `on`.

#### Extended support Tor hidden services

Dojo now provides a v2 and v3 hidden service for:

- Dojo Maintenance Tool and API
- Whirlpool CLI
- Bitcoind
- Explorer

Tor v3 onion addresses are recommended but v2 addresses can be used in the case of new attacks disrupting v3 hidden services.

These onion addresses can be retrieved thanks to the `onion` command of the Dojo Shell Script

'''

# Display Tor v3 onion addresses (default)

> ./dojo.h onion

# Display Tor v3 onion addresses

> ./dojo.h onion v3

# Display Tor v2 onion addresses

> ./dojo.h onion v2
> '''

#### Upgrade of bitcoind to v0.21.0

Upgrade to Bitcoin Core v0.21.0

#### Upgrade of whirlpool to v0.10.9

Upgrade to whirlpool-cli 0.10.9

#### Upgrade of explorer to v2.1.0

Upgrade to btc-rpc-explorer 2.1.0

#### Upgrade of tor to v0.4.4.7

Tor 0.4.4.7 fixes and mitigates multiple issues, including one that made v3 onion services more susceptible to denial-of-service attacks.

#### Upgrade of indexer to v0.4.0

Upgrade to addrindexrs v0.4.0

### Change log

#### MyDojo

- [#mr165](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/165) improve dmt ux
- [#mr166](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/166) add new configuration property BITCOIND_LISTEN_MODE
- [#mr167](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/167) upgrade explorer to btc-rpc-explorer 2.0.2
- [#mr168](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/168) add new getChaintipHeight() method to remote importer and data sources
- [#mr170](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/170) add indexer info to /status endpoint
- [#mr171](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/171) add db and indexer blocks to status screen of dmt
- [#mr172](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/172) upgrade indexer to addrindexrs 0.4.0
- [#mr174](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/174) upgrade whirlpool to whirlpool-cli 0.10.9
- [#mr175](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/175) track and display progress of import/rescan
- [#mr178](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/178) improve dojo shell script
- [#mr179](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/179) update samourai logo
- [#mr181](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/181) add support of xpub deletion from the dmt
- [#mr182](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/182) upgrade bitcoin container with bitcoin core 0.21.0
- [#mr183](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/183) upgrade explorer to btc-rpc-explorer 2.1.0
- [#mr184](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/184) upgrade tor to v0.4.4.6
- [#mr186](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/186) upgrade tor to v0.4.4.6
- [#mr188](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/188) return exit code 2 if install or upgrade is cancelled
- [#mr190](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/190) add new WHIRLPOOL_COORDINATOR_ONION config option
- [#mr191](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/191) add v2 onion addresses for explorer and whirlpool
- [#mr192](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/192) return exit code 1 instead of 2 for aborted install & upgrade
- [#mr193](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/193) reactivate tor v2 hidden service for bitcoind
- [#mr194](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/194) upgrade tor to v0.4.4.7
- [#mr195](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/195) bump block height defining ibd mode
- [9fe22a35](https://code.samourai.io/dojo/samourai-dojo/-/commit/9fe22a356625e0c1aeb18691d617af9118990c84) update .gitignore

#### Bug fixes

- [#mr176](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/176) check that jqxhr['responseJSON']['error'] is a string
- [#mr177](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/177) prevent restart of bitcoin container if bitcoind fails
- [#mr185](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/185) build addrindexrs with --locked argument
- [#mr189](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/189) return a 0 feerate if bitcoind doesn't return an estimate

#### Security

- [#mr173](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/173) replace request-promise-native by axios

#### Documentation

- [#mr180](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/180) add a detailed installation and upgrade guide for ubuntu

#### Credits

- BTCxZelko
- flatcloud0b3
- kenshin-samourai
- LaurentMT
- likewhoa

## Samourai Dojo v1.8.1

### Notable changes

#### Upgrade of tor to v0.4.5.4-rc

Upgrade to Tor v0.4.5.4-rc for a fix mitigating attacks on Tor v3 hidden services

### Change log

#### Security

- [320f8cbf](https://code.samourai.io/dojo/samourai-dojo/-/commit/320f8cbfbe5b6a1e59f5154110216758ed08b9dc) upgrade tor to v0.4.5.4

## Samourai Dojo v1.8.0

### Notable changes

#### New version of the Maintenance Tool

This release introduces a new version of Dojo Maintenance Tool (DMT).

The DMT has been revamped in order to provide a more user-friendly experience.

#### New configuration property BITCOIND_RPC_WORK_QUEUE

This new configuration property added to docker-bitcoind.conf allows to set a custom max depth for the RPC work queue of the full node.

Increasing the value set for this property may help users running Dojo on slower devices when recurring "work queue depth exceeded" errors appear in the logs.

#### New configuration property BITCOIND_SHUTDOWN_DELAY

This new configuration property added to docker-bitcoind.conf allows to set a custom delay before Dojo forces the shutdown of its full node (default delay is 180 seconds).

Increasing the value set for this property may help users running Dojo on slower devices requiring a longer delay for a clean shutdown of the full node.

#### Automatic fallback to a mirror of the Tor archive

If Dojo fails to contact the Tor servers (archive.torproject.org) during an installation or an upgrade, it will automatically try to download Tor source code from a mirror hosted by the EFF (tor.eff.org).

#### Upgrade of bitcoind to v0.20.1

Upgrade to Bitcoin Core v0.20.1

#### New /wallet API endpoint

This new API endpoint combines the results previously returned by the /multiaddr, /unspent and /fees endpoints. See this [doc](https://github.com/Samourai-Wallet/samourai-dojo/blob/master/doc/GET_wallet.md) for more details.

Starting with this version, the /multiaddr and /unspent endpoints are marked as deprecated.

### Change log

#### MyDojo

- [#mr151](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/151) add new /wallet api endpoint
- [#mr153](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/153) add new BITCOIND_RPC_WORK_QUEUE parameter to docker-bitcoind.conf.tpl
- [#mr154](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/154) add new /xpub/impot/status endpoint
- [#mr155](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/155) upgrade bitcoind to bitcoin core 0.20.1
- [#mr156](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/156) automatic fallback to mirror of tor archive
- [#mr157](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/157) add new config property BITCOIND_SHUTDOWN_DELAY
- [#mr160](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/160) new version of the maintenance tool
- [#mr161](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/161) improve the xpub tools screen
- [#mr162](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/162) rework response returned by dojo.sh onion
- [#mr163](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/163) improve presentation of response returned by dojo.sh onion
- [a548bce6](https://code.samourai.io/dojo/samourai-dojo/-/commit/a548bce6dea78297f21368c1e04ee1a021f1f524) bump dojo version in index-example.js

#### Bug fixes

- [#mr158](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/158) fix parsing of message in notification service
- [dbf61217](https://code.samourai.io/dojo/samourai-dojo/-/commit/dbf6121779385f19e99167298ac8a6bf3411422a) fix presentation of message returned by dojo.sh onion
- [5d960071](https://code.samourai.io/dojo/samourai-dojo/-/commit/5d960071cb4832a348e1883057be3d35c7ff747e) update presentation of response returned by dojo.sh onion

#### Security

- [#mr152](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/152) update nodejs modules
- [#mr159](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/159) update version of minimist and helmet

#### Credits

- Crazyk031
- kenshin-samourai
- LaurentMT
- RockyRococo
- sarath
- SatoshiThreepwood
- zeroleak

## Samourai Dojo v1.7.0

### Notable changes

#### New optional strict_mode_vouts added to PushTx endpoints

A new optional "strict mode" is added to the /pushtx and /pushtx/schedule endpoints of the API.

This strict mode enforces a few additional checks on a selected subset of the outputs of a transaction before it's pushed on the P2P network or before it's scheduled for a delayed push.

See this [doc](https://code.samourai.io/dojo/samourai-dojo/-/blob/develop/doc/POST_pushtx.md) for detailed information.

#### Upgrade of whirlpool to v0.10.8

Upgrade to [whirlpool-cli](https://code.samourai.io/whirlpool/whirlpool-client-cli) v0.10.8

A new config parameter `WHIRLPOOL_RESYNC` is added to docker-whirlpool.conf. When set to `on`, mix counters are resynchronized on startup of whirlpool-cli.

### Change log

#### MyDojo

- [#mr142](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/142) add setup of explorer in keys.index.js
- [#mr143](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/143) update doc and package.json with url of new repository
- [#mr144](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/144) switch addrindexrs repo to gitlab
- [#mr145](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/145) explicitely set algo used for jwt signatures
- [#mr146](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/146) upgrade whirlpool to whirlpool-cli 0.10.7
- [#mr147](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/147) add new optional strict_mode_vouts to pushtx endpoints
- [#mr148](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/148) status code pushtx endpoints
- [#mr149](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/149) upgrade whirlpool to whirlpool-cli 0.10.8

#### Credits

- kenshin-samourai
- zeroleak

## Samourai Dojo v1.6.0

### Notable changes

#### Whirlpool CLI

This version of Dojo introduces the support of an optional Whirlpool client ([whirlpool-client-cli](https://code.samourai.io/whirlpool/whirlpool-client-cli)) running inside MyDojo.

This option provides several benefits:

- all communications between the Whirlpool client and Dojo's API are internal to Docker,
- Whirlpool client exposes its API as a Tor hidden service. All communications between Whirlpool GUI and the Whirlpool client are moade over Tor.

See this [documentation](https://github.com/Samourai-Wallet/samourai-dojo/blob/master/doc/DOCKER_advanced_setups.md#local_whirlpool) for the detailed procedure allowing to configure and install the Whirlpool client.

#### Unified logs system

Starting with this version, logs of all containers are managed with the log system provided by Docker.

Logs of all NodeJS submodules (API, Tracker, PushTx, PushTx Orchestrator) are merged into a single stream.

The -d option of `dojo.sh logs` command is deprecated.

See this [documentation](https://github.com/Samourai-Wallet/samourai-dojo/blob/master/doc/DOCKER_setup.md#shell_script) for a list of logs available through the `dojo.sh` command.

#### Upgrade of bitcoind to v0.20.0

Upgrade to Bitcoin Core v0.20.0

#### Upgrade of Tor to v0.4.2.7

Upgrade to [Tor](https://www.torproject.org/) v0.4.2.7

#### Upgrade of BTC RPC Explorer to v2.0.0

Upgrade to [btc-rpc-explorer](https://github.com/janoside/btc-rpc-explorer) v2.0.0

#### Upgrade of addrindexrs to v0.3.0

Upgrade to [addrindexrs](https://github.com/Samourai-Wallet/addrindexrs) v0.3.0

### Change log

#### MyDojo

- [#128](https://github.com/Samourai-Wallet/samourai-dojo/pull/128) drop unneeded reversebuffer util method
- [#142](https://github.com/Samourai-Wallet/samourai-dojo/pull/142) modify results returned by dojo.sh onion
- [#143](https://github.com/Samourai-Wallet/samourai-dojo/pull/143) improve display of dojo version
- [#144](https://github.com/Samourai-Wallet/samourai-dojo/pull/144) add dynamic switch of startup mode
- [#147](https://github.com/Samourai-Wallet/samourai-dojo/pull/147) increase control over ports exposed by dojo
- [#148](https://github.com/Samourai-Wallet/samourai-dojo/pull/148) upgrade explorer to btc-rpc-explorer 2.0.0
- [#149](https://github.com/Samourai-Wallet/samourai-dojo/pull/149) upgrade tor to v0.4.2.7
- [#152](https://github.com/Samourai-Wallet/samourai-dojo/pull/152) add new optional whirlpool container
- [#154](https://github.com/Samourai-Wallet/samourai-dojo/pull/154) manage all logs with docker log system
- [#156](https://github.com/Samourai-Wallet/samourai-dojo/pull/156) upgrade indexer to addrindexrs v0.2.0
- [#157](https://github.com/Samourai-Wallet/samourai-dojo/pull/157) clean-up of log files
- [#158](https://github.com/Samourai-Wallet/samourai-dojo/pull/158) misc improvements in bitcoind rpc transactions class
- [#159](https://github.com/Samourai-Wallet/samourai-dojo/pull/159) upgrade indexer to rust 1.42.0 slim buster
- [#160](https://github.com/Samourai-Wallet/samourai-dojo/pull/160) upgrade bitcoind to bitcoin core 0.20.0
- [#mr141](https://code.samourai.io/dojo/samourai-dojo/-/merge_requests/141) added more header to allow proper cors
- [#163](https://github.com/Samourai-Wallet/samourai-dojo/pull/163) upgrade indexer to addrindexrs 0.3.0
- [#164](https://github.com/Samourai-Wallet/samourai-dojo/pull/164) upgrade whirlpool to whirlpool-cli 0.10.6

#### Bug fixes

- [4ee1f66](https://github.com/Samourai-Wallet/samourai-dojo/commit/4ee1f666b04f5096eae021f2ffb8b94d7323b7da) fix dojo version in index-example.js
- [37c4ac6](https://github.com/Samourai-Wallet/samourai-dojo/commit/37c4ac65d50ea849625c20a53fe260af386cc2f5) add missing quote breaking pushtx-rest-api.js script
- [#150](https://github.com/Samourai-Wallet/samourai-dojo/pull/150) define a floor for tracker normal mode
- [#153](https://github.com/Samourai-Wallet/samourai-dojo/pull/153) fix typo in install scripts causing a copy error when installing or upgrading
- [#155](https://github.com/Samourai-Wallet/samourai-dojo/pull/155) fix typo: laucnhed -> launched
- [#161](https://github.com/Samourai-Wallet/samourai-dojo/pull/161) trap docker & bash messages displayed on dojo.sh stop
- [#162](https://github.com/Samourai-Wallet/samourai-dojo/pull/162) fix path of sha256sums.asc

#### Documentation

- [#139](https://github.com/Samourai-Wallet/samourai-dojo/pull/139) update synology documentation
- [#146](https://github.com/Samourai-Wallet/samourai-dojo/pull/146) fix misleading docs for post_pushtx

#### Credits

- anwfr
- BTCxZelko
- dergigi
- kenshin-samourai
- LaurentMT
- lukechilds
- mikispag
- pajasevi
- zeroleak

## Samourai Dojo v1.5.0

### Notable changes

#### Local indexer of Bitcoin addresses

Previous versions of Dojo provided the choice between 2 data sources for import and rescan operations, the local bitcoind and OXT. This version introduces a new optional Docker container running a local indexer ([addrindexrs](https://github.com/Samourai-Wallet/addrindexrs)) that can be used as an alternative to the 2 existing options.

The local indexer provides private, fast and exhaustive imports and rescans.

Warning: The local indexer requires around 120GB of additionnal disk space during its installation, and around 60GB after the compaction of its database.

See this [documentation](https://github.com/Samourai-Wallet/samourai-dojo/blob/master/doc/DOCKER_advanced_setups.md#local_indexer) for the detailed procedure allowing to configure and install the indexer.

#### Local Electrum server used as data source for imports/rescans

This version of Dojo introduces the support of a local external Electrum server (ElectrumX or Electrs) as the data source of imports and rescans. This option provides the same benefits as the new local indexer to users running an Electrum server.

See this [documentation](https://github.com/Samourai-Wallet/samourai-dojo/blob/master/doc/DOCKER_advanced_setups.md#local_electrum) for the detailed procedure allowing to configure your Electrum server as the data source of imports and rescans.

#### Improved performances of Dojo upgrades

By default, the upgrade process will try to reuse the image layers cached by Docker in order to reduce the duration of upgrades.

A new option for the upgrade command allows to force a complete rebuild of all the containers (equivalemt to the former default behavior of the upgrade process).

```
> ./dojo.sh upgrade --nocache
```

#### Additional controls before installation

A few controls and confirmations were added to the installation process in order to avoid multiple calls leading to problems with database credentials. Additionally, a full uninstallation is forced before a new installation is allowed.

#### Upgrade of bitcoind to v0.19.1

Upgrade to Bitcoin Core v0.19.1

### Change log

#### MyDojo

- [#118](https://github.com/Samourai-Wallet/samourai-dojo/pull/118) add support of local indexers as the data source of imports and rescans
- [#119](https://github.com/Samourai-Wallet/samourai-dojo/pull/119) improve performances of dojo upgrades
- [#120](https://github.com/Samourai-Wallet/samourai-dojo/pull/120) upgrade btc-rpc-explorer to v1.1.8
- [#121](https://github.com/Samourai-Wallet/samourai-dojo/pull/121) add controls and confirmations before reinstalls and uninstalls
- [#124](https://github.com/Samourai-Wallet/samourai-dojo/pull/124) upgrade bitcoin v0.19.1
- [#125](https://github.com/Samourai-Wallet/samourai-dojo/pull/125) improve support of --auto option in dojo.sh
- [#127](https://github.com/Samourai-Wallet/samourai-dojo/pull/127) upgrade btc-rpc-explorer to v1.1.9
- [#129](https://github.com/Samourai-Wallet/samourai-dojo/pull/129) fix mydojo buster

#### Bug fixes

- [#115](https://github.com/Samourai-Wallet/samourai-dojo/pull/115) backport of fix implemented in 1.4.1
- [#131](https://github.com/Samourai-Wallet/samourai-dojo/pull/131) fix issue 130

#### Security

- [#126](https://github.com/Samourai-Wallet/samourai-dojo/pull/126) upgrade nodejs packages

#### Documentation

- [#137](https://github.com/Samourai-Wallet/samourai-dojo/pull/137) improved instructions related to config files

#### Credits

- BTCxZelko
- Crazyk031
- GuerraMoneta
- kenshin-samourai
- LaurentMT

## Samourai Dojo v1.4.1

### Notable changes

#### Prevents a hang of Dojo on shutdown

Since v1.4.0, some users that Dojo is hanging during its shutdown. This release provides a fix for the users affected by this problem.

#### Prevents automatic restarts of bitcoind container

This release removes automatic restarts of the bitcoind container when bitcoind has exited with an error.

### Change log

#### Bug fixes

- [0ff045d](https://github.com/Samourai-Wallet/samourai-dojo/commit/0ff045d1495807902e9fd7dcfbd2fdb4dc21c608) keep bitcoind container up if bitcoind exits with an error
- [bd43526](https://github.com/Samourai-Wallet/samourai-dojo/commit/bd43526bca1f36a1ada07ad799c87b11a897e873) fix for dojo hanging on shutdown
- [3ee85db](https://github.com/Samourai-Wallet/samourai-dojo/commit/3ee85db3bf69f4312204e502c98d414a4180dc53) force kill of docker exec used for testing bitcoind shutdown if command hangs more than 12s

#### Misc.

- [21925f7](https://github.com/Samourai-Wallet/samourai-dojo/commit/21925f7c321974ef7eb55c1ad897a5e02ef52bee) bump versions of dojo and bitcoind container
- [08342e3](https://github.com/Samourai-Wallet/samourai-dojo/commit/08342e3995c473b589bb2a517e5bc30cf5f7dc9a) add trace in stop() function of dojo.sh

### Credits

- BTCxZelko
- Crazyk031
- GuerraMoneta
- kenshin-samourai
- LaurentMT
- mj

## Samourai Dojo v1.4.0

### Notable changes

#### Local block explorer

This release adds a new docker container hosting a local block explorer ([BTC RPC Explorer](https://github.com/janoside/btc-rpc-explorer)).

Access to the block explorer is secured by a password defined in /docker/my-dojo/conf/docker-explorer.conf (see `EXPLORER_KEY` configuration parameter).

_Upgrade procedure_

```
# Stop your Dojo

# Download the Dojo archive for this release

# Override the content of your <dojo_dir> with the content of the Dojo archive

# Edit <dojo_dir>/docker/my-dojo/conf/docker-explorer.conf.tpl and set the value of `EXPLORER_KEY` with a custom password.

# Launch the upgrade of your Dojo with: dojo.sh upgrade
```

This local block explorer is available as a Tor hidden service. Its static onion address can be retrieved with the command

```
dojo.sh onion
```

#### Autostart of Dojo

Starting with this release, Dojo is automatically launched when the docker daemon starts.

### Change log

#### MyDojo

- [#101](https://github.com/Samourai-Wallet/samourai-dojo/pull/101) add --auto and --nolog options to install and upgrade commands
- [#102](https://github.com/Samourai-Wallet/samourai-dojo/pull/102) improve performances of transactions imports
- [#107](https://github.com/Samourai-Wallet/samourai-dojo/pull/107) add optional block explorer
- [#108](https://github.com/Samourai-Wallet/samourai-dojo/pull/108) switch restart policies of containers to always
- [#109](https://github.com/Samourai-Wallet/samourai-dojo/pull/109) use port 80 of keyservers
- [#110](https://github.com/Samourai-Wallet/samourai-dojo/pull/110) replace keyserver
- [#111](https://github.com/Samourai-Wallet/samourai-dojo/pull/111) enable autostart of dojo
- [#113](https://github.com/Samourai-Wallet/samourai-dojo/pull/113) check if dojo is running (start and stop commands)

#### Bug fixes

- [#100](https://github.com/Samourai-Wallet/samourai-dojo/pull/100) fix issue caused by sed -i on osx

#### Documentation

- [#99](https://github.com/Samourai-Wallet/samourai-dojo/pull/99) doc: installation of dojo on synology
- [b12d24d](https://github.com/Samourai-Wallet/samourai-dojo/commit/b12d24d088a95023a8e1c9e8a1b1c4b40491d4a7) update readme

### Credits

- anwfr
- jochemin
- kenshin-samourai
- LaurentMT

## Samourai Dojo v1.3.0

### Notable changes

#### Update of configuration parameters

Configuration parameter `NODE_IMPORT_FROM_BITCOIND` is replaced by `NODE_ACTIVE_INDEXER`.

The supported values for the new parameter are:

- `local_bitcoind` (equivalent to former `NODE_IMPORT_FROM_BITCOIND=active`)
- `third_party_explorer` (equivalent to former `NODE_IMPORT_FROM_BITCOIND=inactive`)

**Upgrade of Dojo to v1.3.0 automatically sets the parameter to the default value** `local_bitcoind`.

#### Installation of Tor from source code archives

Previous versions of Dojo used the git repository operated by the Tor Project during the build of the Tor container. Starting with this version, Dojo will download an archive of the source code.

Users living in countries blocking the access to resources provided by the Tor Project can easily switch to a mirror site by editing this [line](https://github.com/Samourai-Wallet/samourai-dojo/blob/develop/docker/my-dojo/tor/Dockerfile#L4) before installing or upgrading their Dojo.

The default source used by Dojo is the archive provided by the [Tor Project](https://archive.torproject.org/tor-package-archive).

#### Add support of Tor bridges

The Tor container now supports the configuration of Tor bridges. For some users, it may be appropriate to configure Tor bridges in order to circumvent a local censorship of the Tor network. See [this section](https://github.com/Samourai-Wallet/samourai-dojo/blob/develop/doc/DOCKER_advanced_setups.md#tor_bridges) of the documentation for the activation of Tor bridges on your Dojo.

#### Add Blocks rescan feature to the maintenance tool

This version introduces a new "Blocks Rescan" feature accessible from the Maintenance Tool.

"Blocks Rescan" allows to rescan a range of blocks for all the addresses currently tracked by your Dojo (loose addresses or addresses derived for your xpubs). This feature comes in handy when the block confirming a missing transaction is known by the user.

#### Add Esplora as the new external data source for testnet

The testnet version of Dojo now relies on the Esplora API as its external data source for imports and rescans.

Previously used API (BTC.COM and Insight) have been removed.

Default URL used for the Esplora API is https://blockstream.info/testnet. A local Esplora instance can be used by editing this [line](https://github.com/Samourai-Wallet/samourai-dojo/blob/develop/docker/my-dojo/.env#L44).

#### Remove support of HTTPS by NodeJS

Support of HTTPS by the NodeJS server has been removed.

#### Upgrade of bitcoind to v0.19.0.1

Upgrade to Bitcoin Core v0.19.0.1.

#### Update bitcoinjs to v5.1.4

The bitcoinjs library has been updated to v5.1.4.

### Change log

#### MyDojo

- [#71](https://github.com/Samourai-Wallet/samourai-dojo/pull/71) update to use latest bitcoinjs
- [#74](https://github.com/Samourai-Wallet/samourai-dojo/pull/74) adding bridge support to tor-container
- [#80](https://github.com/Samourai-Wallet/samourai-dojo/pull/80) add support of blocks rescans in the maintenance tool
- [#83](https://github.com/Samourai-Wallet/samourai-dojo/pull/83) removed unused support of https by nodejs apps
- [#84](https://github.com/Samourai-Wallet/samourai-dojo/pull/84) install tor from source code archive
- [#85](https://github.com/Samourai-Wallet/samourai-dojo/pull/85) add esplora as a data source for testnet imports and rescans
- [#90](https://github.com/Samourai-Wallet/samourai-dojo/pull/90) update the remote importer
- [#91](https://github.com/Samourai-Wallet/samourai-dojo/pull/91) improve the tracking of loose addresses
- [#93](https://github.com/Samourai-Wallet/samourai-dojo/pull/93) increase timeouts defined in docker-compose files (for raspi hardwares)
- [#93](https://github.com/Samourai-Wallet/samourai-dojo/pull/93) upgrade bitcoind to bitcoin core 0.19.0.1

#### Bug fixes

- [#73](https://github.com/Samourai-Wallet/samourai-dojo/pull/73) remove unhandled promise error
- [#79](https://github.com/Samourai-Wallet/samourai-dojo/pull/79) retry to send sql requests on detection of a lock
- [#94](https://github.com/Samourai-Wallet/samourai-dojo/pull/94) improve the transaction cache implemented for bitcoind rpc client

#### Documentation

- [b5dd967](https://github.com/Samourai-Wallet/samourai-dojo/commit/b5dd9673c159b469fb19f43c33a0c0dd21b2fe5a) update api doc (see #75)
- [16926a8](https://github.com/Samourai-Wallet/samourai-dojo/commit/16926a86fb637fb06510d1418474f62d3570cfd3) update docker doc

#### Misc

- [#76](https://github.com/Samourai-Wallet/samourai-dojo/pull/76) pin versions in package-lock.json

### Credits

- junderw
- kenshin-samourai
- LaurentMT
- nickodev

## Samourai Dojo v1.2.0

### Notable changes

#### Support of testnet

Support of testnet has been added to MyDojo.

See this [doc](./doc/https://github.com/Samourai-Wallet/samourai-dojo/blob/develop/doc/DOCKER_advanced_setups.md#support-of-testnet) for more details.

#### Upgrade of bitcoind to v0.18.1

Upgrade to Bitcoin Core v0.18.1.

#### Fix for issue #59

Fix a bug introduced by Dojo v1.1 when bitcoind is exposed to external apps.

See [issue #59](https://github.com/Samourai-Wallet/samourai-dojo/issues/59).

### Change log

#### MyDojo

- [#46](https://github.com/Samourai-Wallet/samourai-dojo/pull/46) add testnet support to my-dojo
- [#49](https://github.com/Samourai-Wallet/samourai-dojo/pull/49) add support of auth token passed through the authorization http header
- [#54](https://github.com/Samourai-Wallet/samourai-dojo/pull/54) remove /dump/heap endpoint and dependency on heapdump package
- [#55](https://github.com/Samourai-Wallet/samourai-dojo/pull/55) upgrade bitcoind to bitcoin core 0.18.1
- [#60](https://github.com/Samourai-Wallet/samourai-dojo/pull/55) fix for #59 (dojo with exposed bitcoind ports doesn't start)

#### Documentation

- [#50](https://github.com/Samourai-Wallet/samourai-dojo/pull/50) consolidated Mac Instructions
- [#58](https://github.com/Samourai-Wallet/samourai-dojo/pull/58) add instructions to resolve pairing failure

### Credits

- dergigi
- kenshin-samourai
- LaurentMT
- Mark Engelberg
- PuraVida
- pxsocs

## Samourai Dojo v1.1.0

### Notable changes

#### Upgrade mechanism

An upgrade mechanism for MyDojo has been added.

See this [doc](./doc/DOCKER_setup.md#upgrade) for more details.

#### Optional support of an external bitcoin full node

Optional support of an existing Bitcoin full node running outside of Docker has been added.

This setup can be configured thanks to new options defined in ./docker/my-dojo/conf/docker-bitcoind.conf. When this option is activated, the install command skips the installation of bitcoind in Docker.

Note: The Bitcoin full node installed by MyDojo is configured for taking care of your privacy at a network level. You may lose the benefits provided by the default setup if your external full node isn't properly configured. Use at your own risk.

See this [doc](./doc/DOCKER_advanced_setups.md#external_bitcoind) for more details.

#### Optional support of external apps

New options defined in ./docker/my-dojo/conf/docker-bitcoind.conf allow to expose the RPC API and ZMQ notifications provided by the full node of MyDojo to applications runnnig outside of Docker.

Note: Exposing the full node of MyDojo to external applications may damage your privacy. Use at your own risk.

See this [doc](./doc/DOCKER_advanced_setups.md#exposed_rpc_zmq) for more details.

#### Optional support of a static onion address for the full node

A new option defined in ./docker/my-dojo/conf/docker-bitcoind.conf allows to keep a static onion address for your full node.

By default, MyDojo generates a new onion address at each startup. We recommend to keep this default setup for better privacy.

See this [doc](./doc/DOCKER_advanced_setups.md#static_onion) for more details.

#### Clean-up of Docker images

A new "clean" command has been added to Dojo shell script for deleting old Docker images of MyDojo.

This command allows to free disk space on the Docker host.

#### Documentation

Added a new [doc](./doc/DOCKER_advanced_setups.md) for advanced setups.

Added a new [doc](./doc/DOCKER_mac_setup.MD) for MacOS users.

### Change log

#### MyDojo

- [#1](https://github.com/Samourai-Wallet/samourai-dojo/pull/1) my-dojo upgrade mechanism
- [#7](https://github.com/Samourai-Wallet/samourai-dojo/pull/7) support of inbound connections through Tor
- [#8](https://github.com/Samourai-Wallet/samourai-dojo/pull/8) add config option exposing the rpc api and zmq notifications to external apps
- [#10](https://github.com/Samourai-Wallet/samourai-dojo/pull/10) add an option allowing to run dojo on top of an external bitcoind
- [#11](https://github.com/Samourai-Wallet/samourai-dojo/pull/11) clean-up
- [#12](https://github.com/Samourai-Wallet/samourai-dojo/pull/12) extend support of external apps
- [#15](https://github.com/Samourai-Wallet/samourai-dojo/pull/15) fix issue introduced by #10
- [#19](https://github.com/Samourai-Wallet/samourai-dojo/pull/19) fix bitcoind port in torrc
- [#20](https://github.com/Samourai-Wallet/samourai-dojo/pull/20) increase nginx timeout
- [#25](https://github.com/Samourai-Wallet/samourai-dojo/pull/25) force the tracker to derive next indices if a hole is detected
- [#27](https://github.com/Samourai-Wallet/samourai-dojo/pull/27) rework external loop of Orchestrator
- [#28](https://github.com/Samourai-Wallet/samourai-dojo/pull/28) rework RemoteImporter
- [#32](https://github.com/Samourai-Wallet/samourai-dojo/pull/32) change the conditions switching the startup mode of the tracker
- [#33](https://github.com/Samourai-Wallet/samourai-dojo/pull/33) check authentication with admin key
- [#37](https://github.com/Samourai-Wallet/samourai-dojo/pull/37) automatic redirect of onion address to maintenance tool
- [#38](https://github.com/Samourai-Wallet/samourai-dojo/pull/38) dojo shutdown - replace sleep with static delay by docker wait

#### Security

- [#5](https://github.com/Samourai-Wallet/samourai-dojo/pull/5) mydojo - install nodejs
- [#6](https://github.com/Samourai-Wallet/samourai-dojo/pull/6) remove deprecated "new Buffer" in favor of "Buffer.from"
- [#41](https://github.com/Samourai-Wallet/samourai-dojo/pull/41) update nodejs packages

#### Documentation

- [#13](https://github.com/Samourai-Wallet/samourai-dojo/pull/13) included Mac instructions
- [92097d8](https://github.com/Samourai-Wallet/samourai-dojo/commit/92097d8ec7f9488ce0318c452356994315f4be72) doc
- [de4c9b5](https://github.com/Samourai-Wallet/samourai-dojo/commit/de4c9b5e5078b673c7b199503d48e7ceca328285) doc - minor updates
- [fead0bb](https://github.com/Samourai-Wallet/samourai-dojo/commit/fead0bb4b2b6174e637f5cb8c57edd9b55c3a1c7) doc - add link to MacOS install doc
- [#42](https://github.com/Samourai-Wallet/samourai-dojo/pull/42) fix few typos, add backticks for config values
- [#43](https://github.com/Samourai-Wallet/samourai-dojo/pull/43) add missing `d` in `docker-bitcoind.conf`

#### Misc

- [a382e42](https://github.com/Samourai-Wallet/samourai-dojo/commit/a382e42469b884d2eda9fa6f5a3c8ce93a7cd39a) add sql scripts and config files to gitignore

### Credits

- 05nelsonm
- clarkmoody
- dergigi
- hkjn
- kenshin-samourai
- LaurentMT
- michel-foucault
- pxsocs
- Technifocal
