/*!
 * lib/bitcoin/network.js
 * Copyright © 2019 – Katana Cryptographic Ltd. All Rights Reserved.
 */

export const networks = {
	bitcoin: {
		messagePrefix: "\x18Bitcoin Signed Message:\n",
		bech32: "bc",
		bip32: { public: 0x0488b21e, private: 0x0488ade4 },
		pubKeyHash: 0,
		scriptHash: 5,
		wif: 128,
	},
	testnet: {
		messagePrefix: "\x18Bitcoin Signed Message:\n",
		bech32: "tb",
		bip32: { public: 0x043587cf, private: 0x04358394 },
		pubKeyHash: 111,
		scriptHash: 196,
		wif: 239,
	},
};

import keys from "../../keys/index.js";

/**
 * A set of keywords encoding for mainnet
 */
const MAINNET_KEY = ["bitcoin"] as const;

/**
 * A set of keywords encoding for testnet
 */
const TESTNET_KEY = ["testnet", "testing", "test"] as const;

/**
 * A singleton determining which network to run: bitcoin or testnet
 */
class Network {
	[key: string]: unknown;
	declare key: "bitcoin" | "testnet";
	declare network: (typeof networks)["bitcoin"];
	declare ibdBlockHeight: number;
	constructor() {
		// Check if mainnet config is detected in index.js
		for (const kw of MAINNET_KEY) {
			if (kw in keys) {
				this.key = "bitcoin";
				this.network = networks.bitcoin;
				this.ibdBlockHeight = 864700;
				return;
			}
		}
		// Check if testnet config is detected in index.js
		for (const kw of TESTNET_KEY) {
			if (kw in keys) {
				this.key = "testnet";
				this.network = networks.testnet;
				this.ibdBlockHeight = 49000;
				return;
			}
		}
	}
}

export default new Network();
