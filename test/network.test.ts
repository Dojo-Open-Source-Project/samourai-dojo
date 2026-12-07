/**
 * Copyright © 2019 – Katana Cryptographic Ltd. All Rights Reserved.
 */

import assert from "node:assert/strict";
import { describe, it } from "vitest";
import network, { networks } from "../lib/bitcoin/network.js";

describe("InitTest", () => {
	describe("initTests()", () => {
		it("should successfully initialize testnet", () => {
			assert.equal(network.key, "testnet");
			assert.strictEqual(network.network, networks.testnet);
		});
	});
});
