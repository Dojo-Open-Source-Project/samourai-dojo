# WebSocket notifications

Use one Accounts WebSocket to follow new blocks, transactions affecting a wallet, or both. The stream only delivers live events. For wallet notifications, first register the addresses or accounts with [GET /wallet](./GET_wallet.md) or add an HD account with [POST /xpub](./POST_xpub.md). Subscribing does not import addresses or start a rescan.

## Connect

With the bundled MyDojo proxy, append `/inv` to the Accounts API base and change `http` to `ws` or `https` to `wss`.

| Network | REST base                    | WebSocket URL                  |
| ------- | ---------------------------- | ------------------------------ |
| Mainnet | `http://<dojo-host>/v2`      | `ws://<dojo-host>/v2/inv`      |
| Testnet | `http://<dojo-host>/test/v2` | `ws://<dojo-host>/test/v2/inv` |

For an onion address, route both connections through Tor. Use `wss://` when connecting through a TLS proxy. For direct local development, the socket shares the Accounts HTTP listener and accepts upgrades at `/`. The example configuration uses `ws://127.0.0.1:8080/` on mainnet and `ws://127.0.0.1:18080/` on testnet.

Send one JSON object per WebSocket **text** message. The `op` string identifies the operation. When authentication is mandatory, the first message must authenticate within **60 seconds** of connecting. Include the raw access token in `at` on **every** message, including `ping`. The server does not read credentials from the upgrade URL or headers. Omit `at` if authentication is disabled or optional.

## Try it with Node.js

Save this example as `listen.mjs` and run `node listen.mjs` with a Node.js runtime that provides `fetch` and `WebSocket`. Set `DOJO_API` to a reachable REST base from the table and `DOJO_API_KEY` to your API key if required. To also receive transactions, set `DOJO_ADDR` to a tracked address, account key or pipe-separated list.

```js
const { DOJO_API, DOJO_API_KEY, DOJO_ADDR } = process.env;
if (!DOJO_API) throw new Error("Set DOJO_API to your Accounts REST base URL");
const base = DOJO_API.replace(/\/$/, "");
let at;
if (DOJO_API_KEY) {
	const response = await fetch(`${base}/auth/login`, {
		method: "POST",
		body: new URLSearchParams({ apikey: DOJO_API_KEY }),
	});
	if (!response.ok) throw new Error(`Login failed (HTTP ${response.status})`);
	at = (await response.json()).authorizations.access_token;
}

const socket = new WebSocket(base.replace(/^http/, "ws") + "/inv");
socket.onopen = () => {
	socket.send(JSON.stringify({ op: "blocks_sub", at }));
	if (DOJO_ADDR)
		socket.send(JSON.stringify({ op: "addr_sub", addr: DOJO_ADDR, at }));
	socket.send(JSON.stringify({ op: "ping", at }));
};
socket.onmessage = ({ data }) => {
	const { op, x, msg } = JSON.parse(data);
	if (op === "pong") console.log("Connected");
	if (op === "block") console.log("Block", x.height, x.hash);
	if (op === "utx")
		console.log("Transaction", x.hash, x.block_height ?? "unconfirmed");
	if (op === "error") console.error(msg);
};
socket.onerror = () => console.error("WebSocket error");
socket.onclose = ({ code, reason }) => console.log("Closed", code, reason);
```

Expect `Connected` promptly. Subscriptions have **no acknowledgement** or initial snapshot. A `pong` confirms the connection can exchange messages, but cannot confirm that any particular address was accepted.

## Client messages

Replace `<access_token>` with `authorizations.access_token` from [POST /auth/login](./POST_auth_login.md), without a `Bearer` prefix.

| Send                                                         | Effect                                                         |
| ------------------------------------------------------------ | -------------------------------------------------------------- |
| `{"op":"ping","at":"<access_token>"}`                        | Check the connection. The server replies with `{"op":"pong"}`. |
| `{"op":"blocks_sub","at":"<access_token>"}`                  | Receive `block` events as the tracker processes blocks.        |
| `{"op":"addr_sub","addr":"<address>","at":"<access_token>"}` | Receive `utx` events for matching spends and receipts.         |

For multiple entities, send a single `addr` string separated by literal `|` characters, without spaces. This example subscribes to two testnet addresses.

```json
{
	"op": "addr_sub",
	"addr": "tb1qggmkgcrk5zdwm8wlh2nzqv5k7xunv3tqk6w9p0|tb1qyykyu2y9lx6qt2y6j3nur88ssnpuapnug9zuv4",
	"at": "<access_token>"
}
```

You can mix the following on the same network.

- **Loose addresses** match the address on an output or the previous output spent by an input.
- **HD account keys** cover the account's tracked receiving and change addresses. Dojo normalizes `xpub`, `ypub` and `zpub` to `xpub`, and `tpub`, `upub` and `vpub` to `tpub`. When Dojo associates an input or output with an HD account, it matches **only the account key**. Subscribe to that key even if you know the individual address.
- **Compressed public keys** are 66 hex characters starting with `02` or `03`. Dojo derives P2PKH, P2SH-P2WPKH and P2WPKH addresses for each key.

Additional subscriptions accumulate on the connection. Send only new entities. **Repeating the exact same `addr` string within 60 seconds can close the socket**, even on a different connection to the same Accounts process. Use `ping` for keepalives. There is no unsubscribe operation. Close the socket to remove all its subscriptions.

## Server notifications

### New block (`block`)

```json
{
	"op": "block",
	"x": {
		"height": 820468,
		"hash": "00000000000000000001558a524524bc9f54c77ae7f219a0342f43a079722e62"
	}
}
```

### Wallet transaction (`utx`)

Each notification combines all matches for this connection. **Only matching inputs and outputs appear**. Either array can be empty. Use `vin` and `n` for the original transaction indexes, since array positions can change after filtering. Fetch [GET /tx/:txid](./GET_tx.md) with `x.hash` for the complete transaction.

```json
{
	"op": "utx",
	"x": {
		"hash": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
		"time": 1700000000,
		"version": 2,
		"locktime": 0,
		"inputs": [
			{
				"vin": 0,
				"sequence": 4294967293,
				"prev_out": {
					"txid": "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
					"vout": 1,
					"value": 50000,
					"addr": "tb1qggmkgcrk5zdwm8wlh2nzqv5k7xunv3tqk6w9p0",
					"script": "00144237646076a09aed9ddfbaa6203296f1b9364560"
				}
			}
		],
		"out": [
			{
				"n": 1,
				"value": 12000,
				"addr": "tb1qyykyu2y9lx6qt2y6j3nur88ssnpuapnug9zuv4",
				"script": "0014212c4e2885f9b405a89a9467c19cf084c3ce867c"
			}
		]
	}
}
```

- `time` is a Unix timestamp in seconds. Each `value` is in satoshis. Each `script` is the output script in hex.
- `block_height` is omitted for unconfirmed transactions. A `utx` event can also carry a confirmed transaction with an integer `block_height`. Update existing records by `hash` if you receive the same transaction again. Use [GET /txs](./GET_txs.md) to check confirmations after a block.
- For HD matches, `inputs[].prev_out.xpub` or `out[].xpub` contains the normalized account key in `m` and a derivation `path` such as `M/0/3` (receiving) or `M/1/2` (change).
- For public key matches, `inputs[].pubkey` or `out[].pubkey` may contain the compressed key. On inputs, this field sits alongside `prev_out`.

## Keep the connection open and recover from errors

The bundled proxy has a 600-second read timeout. On quiet connections, send a JSON `ping` periodically, for example every five minutes. The server checks token validity when it receives a client message. If the access token has expired, call [POST /auth/refresh](./POST_auth_refresh.md) before sending the next message and use the new access token on the same socket. If the refresh token has expired, log in again.

| Symptom                                                                                            | Cause and recovery                                                                                                                                                               |
| -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HTTP 503 during upgrade                                                                            | The Accounts process allows 32 connections awaiting authentication and 256 total, including closing sockets. Reuse connections and retry with backoff.                           |
| `{"op":"error","msg":"Missing JSON Web Token"}` or `{"op":"error","msg":"Invalid JSON Web Token"}` | Authentication failed. The server closes with code `1008`. Reconnect with a valid access token.                                                                                  |
| Close `1008` (`Connection policy violation`) without an error message                              | Check the first-message deadline, binary messages and duplicate `addr_sub` requests. Allow the 60-second duplicate window to pass before retrying an identical list.             |
| No reply                                                                                           | Malformed JSON, unknown operations and invalid entities can be ignored without a response. Check the network and tracking status, then send a valid `ping` to test connectivity. |

Complete the close handshake promptly. The server forcibly terminates a policy-closed socket after one second. After reconnecting, resubscribe and reconcile missed events with [GET /latest-block](./GET_latest_block.md) and [GET /wallet](./GET_wallet.md) or [GET /txs](./GET_txs.md). There is no replay or resume cursor.
